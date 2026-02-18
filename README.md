# JARVIS - AI Assistant Project

A futuristic, J.A.R.V.I.S.-inspired web assistant with a bridge to local system controls.

## Features
- **Futuristic HUD**: Sleek, animated interface with real-time system metrics.
- **Voice Interaction**: Integrated speech recognition and synthesis.
- **System Control**: Local Python bridge to control volume, take screenshots, and open applications.
- **Contextual Responses**: Knowledge base for personalized greetings and emotional support.

## Setup

1. **Clone the repository**:
   ```bash
   git clone https://github.com/anshgupta110805/arjun.git
   cd arjun
   ```

2. **Backend Setup**:
   - Ensure you have Python installed.
   - Install dependencies:
     ```bash
     pip install flask flask-cors psutil
     ```
   - Start the bridge:
     ```bash
     python bridge.py
     ```

3. **Frontend**:
   - Open `index.html` in your browser (preferably Google Chrome).
   - Click **"INITIALIZE VOICE"** to start.

## Tech Stack
- **Frontend**: HTML5, CSS3 (Glassmorphism), JavaScript (Web Speech API).
- **Backend**: Python (Flask).
