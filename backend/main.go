package main

import (
	"bytes"
	"context"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"os/exec"
	"time"

	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin:     func(r *http.Request) bool { return true },
}

func serveWs(hub *Hub, w http.ResponseWriter, r *http.Request) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Println(err)
		return
	}
	client := &Client{hub: hub, conn: conn, send: make(chan Message, 256)}
	client.hub.register <- client

	go client.writePump()
	go client.readPump()
}

type ToneRequest struct {
	Lines   []string  `json:"lines,omitempty"`
	History []Message `json:"history,omitempty"`
}

type ToneResponse struct {
	Tone     string         `json:"tone"`
	Score    float64        `json:"score"`
	Evidence map[string]int `json:"evidence"`
}

func main() {
	hub := NewHub()
	go hub.Run()

	http.HandleFunc("/ws", func(w http.ResponseWriter, r *http.Request) {
		serveWs(hub, w, r)
	})
	http.HandleFunc("/tone", toneHandler)

	log.Println("Server listening on :8080")
	log.Fatal(http.ListenAndServe(":8080", nil))
}

func toneHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
	w.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS")
	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var req ToneRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid json", http.StatusBadRequest)
		return
	}

	var input bytes.Buffer
	for _, line := range req.Lines {
		if line == "" {
			continue
		}
		input.WriteString(line)
		input.WriteString("\n")
	}
	for _, msg := range req.History {
		if msg.Content == "" {
			continue
		}
		input.WriteString(msg.Username)
		input.WriteString(": ")
		input.WriteString(msg.Content)
		input.WriteString("\n")
	}
	if input.Len() == 0 {
		http.Error(w, "no content to analyze", http.StatusBadRequest)
		return
	}

	ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
	defer cancel()

	scriptPath := resolveToneScriptPath()
	cmd := exec.CommandContext(ctx, "python", scriptPath)
	cmd.Stdin = bytes.NewReader(input.Bytes())
	var stdout bytes.Buffer
	var stderr bytes.Buffer
	cmd.Stdout = &stdout
	cmd.Stderr = &stderr

	if err := cmd.Run(); err != nil {
		if ctx.Err() == context.DeadlineExceeded {
			http.Error(w, "tone ai timeout", http.StatusGatewayTimeout)
			return
		}
		log.Printf("tone ai error: %v, stderr: %s", err, stderr.String())
		http.Error(w, "tone ai failed", http.StatusBadGateway)
		return
	}

	var resp ToneResponse
	if err := json.Unmarshal(stdout.Bytes(), &resp); err != nil {
		log.Printf("tone ai parse error: %v, output: %s", err, stdout.String())
		http.Error(w, "tone ai parse failed", http.StatusBadGateway)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(resp)
}

func resolveToneScriptPath() string {
	if _, err := os.Stat("tone_ai.py"); err == nil {
		return "tone_ai.py"
	}
	return "backend/tone_ai.py"
}
