import serial
import json
import urllib.request

WOKWI_PORT = "rfc2217://localhost:4000"
NODE_URL = "http://localhost:3001/api/wokwi/data"

print("================================")
print("     FUELGUARD WOKWI BRIDGE")
print("================================")
print("Connecting to Wokwi...")
print("")

ser = serial.serial_for_url(
    WOKWI_PORT,
    baudrate=115200,
    timeout=1
)

print("Connected to Wokwi!")
print("Waiting for FUELGUARD_JSON...")
print("")


def send_to_node(data):
    try:
        body = json.dumps(data).encode("utf-8")

        request = urllib.request.Request(
            NODE_URL,
            data=body,
            headers={
                "Content-Type": "application/json"
            },
            method="POST"
        )

        with urllib.request.urlopen(request, timeout=2) as response:
            response.read()

        print("WOKWI → NODE → REACT")
        print(data)
        print("")

    except Exception as error:
        print("Node server connection error:")
        print(error)
        print("")


while True:
    try:
        line = ser.readline().decode(
            "utf-8",
            errors="ignore"
        ).strip()

        if not line:
            continue

        if not line.startswith("FUELGUARD_JSON:"):
            continue

        json_text = line[len("FUELGUARD_JSON:"):]

        try:
            data = json.loads(json_text)
            send_to_node(data)

        except json.JSONDecodeError:
            print("Invalid JSON received:")
            print(json_text)

    except KeyboardInterrupt:
        print("")
        print("Bridge stopped.")
        break

    except Exception as error:
        print("Serial error:")
        print(error)
        break

ser.close()