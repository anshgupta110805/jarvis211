from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
import psutil
import subprocess
import os
import platform
import socket

app = Flask(__name__)
CORS(app)

# --- Static File Serving ---
@app.route('/')
def index():
    return send_from_directory('.', 'index.html')

@app.route('/<path:path>')
def send_static(path):
    return send_from_directory('.', path)

def get_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        # doesn't even have to be reachable
        s.connect(('10.255.255.255', 1))
        IP = s.getsockname()[0]
    except Exception:
        IP = '127.0.0.1'
    finally:
        s.close()
    return IP

@app.route('/status', methods=['GET'])
def get_status():
    cpu = psutil.cpu_percent(interval=None)
    memory = psutil.virtual_memory().percent
    # Get battery if possible (fallback for desktop)
    battery = psutil.sensors_battery()
    battery_data = {
        "percent": battery.percent if battery else 100,
        "power_plugged": battery.power_plugged if battery else True
    }
    
    return jsonify({
        "cpu": cpu,
        "memory": memory,
        "battery": battery_data,
        "os": platform.system()
    })

@app.route('/open', methods=['POST'])
def open_app():
    data = request.json
    app_name = data.get('app', '').lower()
    
    try:
        if platform.system() == "Darwin":  # macOS
            if "chrome" in app_name:
                subprocess.Popen(["open", "-a", "Google Chrome"])
            elif "safari" in app_name:
                subprocess.Popen(["open", "-a", "Safari"])
            elif "spotify" in app_name:
                subprocess.Popen(["open", "-a", "Spotify"])
            elif "terminal" in app_name:
                subprocess.Popen(["open", "-a", "Terminal"])
            else:
                # Try generic open
                subprocess.Popen(["open", "-a", app_name.capitalize()])
        
        return jsonify({"status": "success", "message": f"Opening {app_name}"})
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500

@app.route('/control', methods=['POST'])
def system_control():
    data = request.json
    action = data.get('action', '')
    
    try:
        if action == "volume_up":
            os.system("osascript -e 'set volume output volume (output volume of (get volume settings) + 10)'")
        elif action == "volume_down":
            os.system("osascript -e 'set volume output volume (output volume of (get volume settings) - 10)'")
        elif action == "mute":
            os.system("osascript -e 'set volume with output muted'")
        elif action == "screenshot":
            # Save to Desktop with timestamp
            from datetime import datetime
            path = os.path.expanduser("~/Desktop")
            filename = f"JARVIS_Capture_{datetime.now().strftime('%Y%m%d_%H%M%S')}.png"
            fullpath = os.path.join(path, filename)
            if platform.system() == "Darwin":
                subprocess.Popen(["screencapture", fullpath])
            return jsonify({"status": "success", "message": f"Screenshot saved to {filename}"})
            
        return jsonify({"status": "success"})
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500

if __name__ == '__main__':
    local_ip = get_ip()
    print(f"\n[JARVIS BRIDGE ONLINE]")
    print(f"Local Access: http://localhost:5000")
    print(f"Network Access: http://{local_ip}:5000")
    print("-" * 30)
    app.run(host='0.0.0.0', port=5000)
