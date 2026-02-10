import re


POSITIVE = {
    "great", "awesome", "nice", "love", "happy", "cool", "amazing", "good",
    "thanks", "thank", "yay", "lol", "lmao", "perfect", "fantastic", "sweet",
    "win", "wins", "success", "succeed", "smooth", "easy", "fixed",
    "working", "resolved", "appreciate", "grateful", "brilliant",
}
NEGATIVE = {
    "bad", "sad", "angry", "mad", "hate", "terrible", "awful", "worst",
    "sorry", "ugh", "annoyed", "frustrated", "broken", "bug", "issue",
    "fails", "failed", "failing", "error", "errors", "problem", "problems",
    "crash", "crashed", "hang", "stuck", "slow", "lag", "confusing",
}
QUESTION = {"?", "why", "how", "what", "when", "where", "who", "can", "does", "do", "is", "are"}
EXCITED = {"!", "wow", "omg", "yo", "yay", "lets", "let's", "woo", "yess"}
INTENSIFIERS = {"very", "really", "so", "extremely", "super", "too", "quite", "absolutely"}
NEGATIONS = {"not", "no", "never", "dont", "don't", "isnt", "isn't", "cant", "can't", "wont", "won't"}
POSITIVE_EMOJI = {"😀", "😄", "😊", "😍", "😁", "👍", "🎉", "✅", "🔥", "❤️"}
NEGATIVE_EMOJI = {"😞", "😡", "👎", "💔", "⚠️", "❌", "😭", "😤"}


def tokenize(text):
    return re.findall(r"[a-zA-Z']+", text.lower())


def is_shouting(text):
    letters = [c for c in text if c.isalpha()]
    if len(letters) < 6:
        return False
    upper = sum(1 for c in letters if c.isupper())
    return upper / float(len(letters)) > 0.6


def score_tone(text):
    tokens = tokenize(text)
    pos = 0
    neg = 0
    intensity = 0
    negation_window = 0

    for t in tokens:
        if t in INTENSIFIERS:
            intensity += 1
            negation_window = 0
            continue
        if t in NEGATIONS:
            negation_window = 3
            continue

        is_pos = t in POSITIVE
        is_neg = t in NEGATIVE
        if negation_window > 0:
            if is_pos:
                neg += 1
            elif is_neg:
                pos += 1
            negation_window -= 1
            continue

        if is_pos:
            pos += 1
        if is_neg:
            neg += 1
    q = sum(1 for t in tokens if t in QUESTION) + text.count("?")
    ex = sum(1 for t in tokens if t in EXCITED) + text.count("!")
    emoji_pos = sum(text.count(e) for e in POSITIVE_EMOJI)
    emoji_neg = sum(text.count(e) for e in NEGATIVE_EMOJI)

    score = (pos - neg) + (0.2 * ex) - (0.1 * q) + (0.3 * intensity)
    score += 0.6 * emoji_pos
    score -= 0.6 * emoji_neg
    if is_shouting(text):
        score -= 0.8 if neg >= pos else -0.2
    if score >= 2:
        tone = "positive"
    elif score <= -2:
        tone = "negative"
    else:
        tone = "neutral"

    if ex >= 2 and tone in ("positive", "neutral"):
        tone = "excited"
    if q >= 3 and tone == "neutral":
        tone = "curious"
    if is_shouting(text) and tone == "negative":
        tone = "angry"

    return {
        "tone": tone,
        "score": round(score, 2),
        "evidence": {
            "positive": pos,
            "negative": neg,
            "questions": q,
            "exclaim": ex,
            "intensity": intensity,
            "emoji_pos": emoji_pos,
            "emoji_neg": emoji_neg,
            "shouting": 1 if is_shouting(text) else 0,
        },
    }


def analyze_conversation(lines):
    joined = " ".join(line.strip() for line in lines if line.strip())
    return score_tone(joined)


if __name__ == "__main__":
    import sys
    import json

    try:
        if sys.stdin.isatty():
            print("Enter conversation lines (Ctrl+D to finish):")
        data = sys.stdin.read().splitlines()
        result = analyze_conversation(data)
        print(json.dumps(result))
    except Exception as exc:
        sys.stderr.write("tone_ai error: %s\n" % exc)
        sys.exit(1)
