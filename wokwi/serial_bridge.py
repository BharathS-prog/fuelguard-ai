import serial
import json
import urllib.request
import sys

WOKWI_PORT = "rfc2217://localhost:4000"
NODE_URL = "http://localhost:3001/api/wokwi/data"

print("================================")
print("     FUELGUARD WOKWI BRIDGE")
print("================================")
print("Connecting to Wokwi at {}...".format(WOKWI_PORT))
print("")

try:
    ser = serial.serial_for_url(
        WOKWI_PORT,
        baudrate=115200,
        timeout=1
    )
    print("Connected to Wokwi!")
    print("Waiting for FUELGUARD_JSON...")
    print("")
except Exception as e:
    print("Connection error to Wokwi ({}):".format(WOKWI_PORT))
    print(e)
    print("")
    print("Tip: Make sure the Wokwi simulation in diagram.json is running with RFC2217 serial enabled on port 4000.")
    sys.exit(1)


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

        print("WOKWI -> NODE -> REACT")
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
