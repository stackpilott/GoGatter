package main

import (
	"log"

	"github.com/gorilla/websocket"
)

// Message defines the JSON structure for our chat
type Message struct {
	Type     string   `json:"type"` // "boot", "chat", or "users"
	Username string   `json:"username"`
	Content  string   `json:"content"`
	Users    []string `json:"users,omitempty"` // omitempty hide this if it's nil
}

type Client struct {
	hub  *Hub
	conn *websocket.Conn
	send chan Message // Now a channel of Message structs
}

func (c *Client) readPump() {
	defer func() {
		c.hub.unregister <- c
		c.conn.Close()
	}()
	for {
		var msg Message
		// Decode JSON from the frontend
		err := c.conn.ReadJSON(&msg)
		if err != nil {
			log.Printf("error: %v", err)
			break
		}
		c.hub.broadcast <- msg
	}
}

func (c *Client) writePump() {
	defer c.conn.Close()
	for msg := range c.send {
		// Send as JSON to the frontend
		err := c.conn.WriteJSON(msg)
		if err != nil {
			return
		}
	}
}
