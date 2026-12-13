"""
FuelGuard AI - ESP32 Wokwi Serial Bridge
Bridges Wokwi RFC2217 serial telemetry to the FuelGuard AI Node.js backend.
Also provides a standalone simulator mode for end-to-end integration testing.
"""

import sys
import time
import json
import random
import argparse
import urllib.request
import urllib.error

try:
    import serial
except ImportError:
    print("[Error] 'pyserial' is not installed. Run: pip install pyserial")
    sys.exit(1)

DEFAULT_WOKWI_PORT = "rfc2217://localhost:4000"
DEFAULT_NODE_URL = "http://localhost:3002/api/wokwi/data"

def parse_args():
    parser = argparse.ArgumentParser(description="FuelGuard AI ESP32 Wokwi Serial Bridge")
    parser.add_argument("--port", default=DEFAULT_WOKWI_PORT, help="Wokwi RFC2217 URL or COM port (e.g., rfc2217://localhost:4000)")
    parser.add_argument("--url", default=DEFAULT_NODE_URL, help="Node server telemetry ingestion endpoint")
    parser.add_argument("--simulate", action="store_true", help="Run simulated ESP32 sensor telemetry feed")
    parser.add_argument("--interval", type=float, default=1.0, help="Simulation interval in seconds (default: 1.0s)")
    return parser.parse_args()

def validate_telemetry_packet(data):
    """Validates incoming ESP32 JSON telemetry packet before forwarding."""
    if not isinstance(data, dict):
        return False, "Packet must be a JSON object"
    required = ("temperature", "motion", "riskLevel")
    for field in required:
        if field not in data or not isinstance(data[field], (int, float)) or isinstance(data[field], bool):
            return False, f"Invalid or missing numeric field: {field}"
    if not (0 <= int(data["riskLevel"]) <= 4):
        return False, "riskLevel must be between 0 and 4"
    return True, None


def send_to_node(node_url, data):
    """Sends validated JSON telemetry packet to Node.js backend via HTTP POST."""
    try:
        body = json.dumps(data).encode("utf-8")
        request = urllib.request.Request(
            node_url,
            data=body,
            headers={"Content-Type": "application/json"},
            method="POST"
        )
        with urllib.request.urlopen(request, timeout=3) as response:
            return 200 <= response.status < 300
    except urllib.error.HTTPError as err:
        print(f"[Bridge Error] Backend rejected telemetry (HTTP {err.code}): {err.reason}")
        return False
    except urllib.error.URLError as err:
        print(f"[Bridge Error] Cannot connect to backend server at {node_url}: {err.reason}")
        return False
    except Exception as err:
        print(f"[Bridge Error] Telemetry send failed: {err}")
        return False

def run_simulation(node_url, interval):
    """Generates realistic telemetry matching the ESP32 firmware output."""
    print("==================================================")
    print("      FUELGUARD ESP32 TELEMETRY SIMULATOR         ")
    print("==================================================")
    print(f"Target Server: {node_url}")
    print(f"Streaming frequency: Every {interval}s")
    print("Press Ctrl+C to terminate simulator.")
    print("--------------------------------------------------")

    risk_states = [
        (0, "STABLE", "Normal safe operation", 22.0, 24.5, 0.1, 0.8),
        (1, "LOW", "Elevated activity detected", 25.0, 31.0, 1.2, 2.8),
        (2, "MODERATE", "Thermal/motion warning threshold", 36.0, 44.0, 3.5, 5.5),
        (3, "HIGH", "High hazard state - active alarm", 46.0, 58.0, 6.0, 8.5),
        (4, "CRITICAL", "Critical physical limit exceeded", 61.0, 75.0, 9.0, 14.0)
    ]

    cycle_index = 0
    step_count = 0

    while True:
        try:
            # Gradually evolve through realistic sensor states
            step_count += 1
            if step_count % 10 == 0:
                cycle_index = (cycle_index + 1) % len(risk_states)

            risk_level, risk_name, base_message, temp_min, temp_max, mot_min, mot_max = risk_states[cycle_index]

            temp = round(random.uniform(temp_min, temp_max), 2)
            acc_x = round(random.uniform(-1.5, 1.5), 2)
            acc_y = round(random.uniform(-1.5, 1.5), 2)
            acc_z = round(random.uniform(8.5, 11.0), 2)
            motion = round(random.uniform(mot_min, mot_max), 2)
            buzzer_silenced = risk_level >= 3 and random.random() < 0.2

            payload = {
                "temperature": temp,
                "accelerationX": acc_x,
                "accelerationY": acc_y,
                "accelerationZ": acc_z,
                "motion": motion,
                "riskLevel": risk_level,
                "riskName": risk_name,
                "message": base_message,
                "buzzerSilenced": buzzer_silenced
            }

            success = send_to_node(node_url, payload)
            status_tag = "[OK 200]" if success else "[FAIL]"
            print(f"{status_tag} ESP32 -> Server -> React | Risk {risk_level} ({risk_name}) | Temp: {temp}C | Motion: {motion}")

            time.sleep(interval)
        except KeyboardInterrupt:
            print("\n[Simulator stopped by user]")
            break

def run_serial_bridge(wokwi_port, node_url):
    """Connects to Wokwi RFC2217 serial socket or hardware COM port with auto-reconnect."""
    print("==================================================")
    print("           FUELGUARD WOKWI SERIAL BRIDGE          ")
    print("==================================================")
    print(f"Connecting to Wokwi / ESP32 Serial at: {wokwi_port}")
    print(f"Relaying telemetry to: {node_url}")
    print("--------------------------------------------------")

    backoff = 2
    while True:
        ser = None
        try:
            print(f"[Connecting] Attempting connection to {wokwi_port}...")
            ser = serial.serial_for_url(wokwi_port, baudrate=115200, timeout=1)
            backoff = 2
            print("[Connected] Connection established to Wokwi/ESP32 serial interface!")
            print("Listening for FUELGUARD_JSON telemetry packets...\n")

            while True:
                line = ser.readline().decode("utf-8", errors="ignore").strip()
                if not line:
                    continue

                if line.startswith("FUELGUARD_JSON:"):
                    json_text = line[len("FUELGUARD_JSON:"):]
                    try:
                        data = json.loads(json_text)
                        valid, reason = validate_telemetry_packet(data)
                        if not valid:
                            print(f"[Warn] Rejected malformed telemetry: {reason}")
                            continue
                        success = send_to_node(node_url, data)
                        tag = "[OK 200]" if success else "[ERR]"
                        print(f"{tag} Relayed: Risk {data.get('riskLevel')} ({data.get('riskName')}) | Temp: {data.get('temperature')}C | Motion: {data.get('motion')}")
                    except json.JSONDecodeError:
                        print(f"[Warn] Malformed JSON: {json_text}")

        except KeyboardInterrupt:
            print("\n[Bridge stopped by user]")
            break
        except Exception as err:
            print(f"[Connection Error] {err}")
            print("[Notice] Make sure Wokwi simulation diagram.json is running (RFC2217 port 4000).")
            print(f"[Retry] Retrying connection in {backoff} seconds... (Press Ctrl+C to abort)")
            try:
                time.sleep(backoff)
                backoff = min(backoff * 2, 15)
            except KeyboardInterrupt:
                print("\n[Bridge aborted]")
                break
        finally:
            if ser is not None:
                try:
                    ser.close()
                except Exception:
                    pass

if __name__ == "__main__":
    args = parse_args()
    if args.simulate:
        run_simulation(args.url, args.interval)
    else:
        run_serial_bridge(args.port, args.url)
