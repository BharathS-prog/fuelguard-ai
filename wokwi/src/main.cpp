#include <Arduino.h>

#include <Wire.h>

#include <math.h>

#include <Adafruit_MPU6050.h>

#include <Adafruit_Sensor.h>

#include <OneWire.h>

#include <DallasTemperature.h>

#include <Adafruit_GFX.h>

#include <Adafruit_SSD1306.h>

// =========================

// PIN CONFIGURATION

// =========================

#define SDA_PIN       21

#define SCL_PIN       22

#define TEMP_PIN      4

#define BUTTON_PIN    18

#define BUZZER_PIN    25

#define RED_PIN       16

#define GREEN_PIN     17

#define BLUE_PIN      27

// =========================

// OLED CONFIGURATION

// =========================

#define SCREEN_WIDTH  128

#define SCREEN_HEIGHT 64

#define OLED_ADDRESS  0x3C

Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, -1);

// =========================

// SENSOR OBJECTS

// =========================

Adafruit_MPU6050 mpu;

OneWire oneWire(TEMP_PIN);

DallasTemperature temperatureSensor(&oneWire);

// =========================

// GLOBAL VARIABLES

// =========================

float temperatureC = 0.0f;

float accelerationX = 0.0f;

float accelerationY = 0.0f;

float accelerationZ = 0.0f;

float motionValue = 0.0f;

// Risk values: 0=STABLE, 1=LOW, 2=MODERATE, 3=HIGH, 4=CRITICAL

int riskLevel = 0;

// Button test mode temporarily overrides sensor-calculated risk.

bool manualRiskTest = false;

unsigned long manualRiskTestUntil = 0;

const unsigned long MANUAL_RISK_TEST_DURATION = 5000UL;

bool buzzerSilenced = false;

unsigned long buzzerSilencedUntil = 0;

unsigned long lastSensorRead = 0;

const unsigned long SENSOR_INTERVAL = 1000UL;

// Button debounce state

bool buttonLastRawState = HIGH;

bool buttonStableState = HIGH;

unsigned long buttonLastChange = 0;

const unsigned long DEBOUNCE_TIME = 40UL;

// =========================

// RISK INFORMATION

// =========================

const char* getRiskName(int level)

{

    switch (level)

    {

        case 0: return "STABLE";

        case 1: return "LOW";

        case 2: return "MODERATE";

        case 3: return "HIGH";

        case 4: return "CRITICAL";

        default: return "UNKNOWN";

    }

}

const char* getRiskMessage(int level)

{

    switch (level)

    {

        case 0: return "Normal operation";

        case 1: return "Slight abnormality";

        case 2: return "Monitor vehicle";

        case 3: return "Safety warning";

        case 4: return "Immediate attention";

        default: return "Unknown condition";

    }

}

// =========================

// RGB LED

// =========================

void setRGB(int red, int green, int blue)

{

    digitalWrite(RED_PIN, red);

    digitalWrite(GREEN_PIN, green);

    digitalWrite(BLUE_PIN, blue);

}

void updateRGB()

{

    switch (riskLevel)

    {

        case 0: setRGB(LOW, HIGH, LOW);  break; // Green

        case 1: setRGB(LOW, LOW, HIGH);   break; // Blue

        case 2: setRGB(HIGH, HIGH, LOW);  break; // Yellow

        case 3: setRGB(HIGH, HIGH, LOW);  break; // Orange approximation

        case 4: setRGB(HIGH, LOW, LOW);   break; // Red

        default: setRGB(LOW, LOW, LOW);   break;

    }

}

// =========================

// BUZZER

// =========================

void updateBuzzer()

{

    if (buzzerSilenced && (long)(millis() - buzzerSilencedUntil) >= 0)

    {

        buzzerSilenced = false;

        Serial.println("Buzzer silence period ended.");

    }

    digitalWrite(BUZZER_PIN, (riskLevel >= 3 && !buzzerSilenced) ? HIGH : LOW);

}

// =========================

// SERIAL OUTPUT

// =========================

void printSensorData()

{

    Serial.println();

    Serial.println("========== FUELGUARD AI ==========");

    Serial.print("Temperature: "); Serial.print(temperatureC, 2); Serial.println(" C");

    Serial.print("Acceleration X: "); Serial.println(accelerationX, 2);

    Serial.print("Acceleration Y: "); Serial.println(accelerationY, 2);

    Serial.print("Acceleration Z: "); Serial.println(accelerationZ, 2);

    Serial.print("Motion: "); Serial.println(motionValue, 2);

    Serial.print("AI Risk Level: "); Serial.println(riskLevel);

    Serial.print("Risk Name: "); Serial.println(getRiskName(riskLevel));

    Serial.print("Message: "); Serial.println(getRiskMessage(riskLevel));

    // Keep the prefix and JSON payload on one physical serial line for the Python bridge.

    Serial.print("FUELGUARD_JSON:{");

    Serial.print("\"temperature\":"); Serial.print(temperatureC, 2);

    Serial.print(",\"accelerationX\":"); Serial.print(accelerationX, 2);

    Serial.print(",\"accelerationY\":"); Serial.print(accelerationY, 2);

    Serial.print(",\"accelerationZ\":"); Serial.print(accelerationZ, 2);

    Serial.print(",\"motion\":"); Serial.print(motionValue, 2);

    Serial.print(",\"riskLevel\":"); Serial.print(riskLevel);

    Serial.print(",\"riskName\":\""); Serial.print(getRiskName(riskLevel)); Serial.print("\"");

    Serial.print(",\"message\":\""); Serial.print(getRiskMessage(riskLevel)); Serial.print("\"");

    Serial.print(",\"buzzerSilenced\":"); Serial.print(buzzerSilenced ? "true" : "false");

    Serial.println("}");

}

// =========================

// OLED DISPLAY

// =========================

void updateDisplay()

{

    display.clearDisplay();

    display.setTextColor(SSD1306_WHITE);

    display.setTextSize(1);

    display.setCursor(0, 0);

    display.println("FUELGUARD AI");

    display.drawLine(0, 10, 127, 10, SSD1306_WHITE);

    display.setTextSize(2);

    display.setCursor(0, 14);

    display.print("RISK ");

    display.print(riskLevel);

    display.setTextSize(1);

    display.setCursor(72, 18);

    display.println(getRiskName(riskLevel));

    display.setCursor(0, 37);

    display.print("TEMP: ");

    display.print(temperatureC, 1);

    display.println(" C");

    display.setCursor(0, 48);

    display.print("MOTION: ");

    display.print(motionValue, 2);

    display.display();

}

// =========================

// BUTTON

// =========================

void checkButton()

{

    const bool rawState = digitalRead(BUTTON_PIN);

    if (rawState != buttonLastRawState)

    {

        buttonLastChange = millis();

        buttonLastRawState = rawState;

    }

    if ((millis() - buttonLastChange) >= DEBOUNCE_TIME && rawState != buttonStableState)

    {

        buttonStableState = rawState;

        // INPUT_PULLUP means a press is LOW (button between GPIO 18 and GND).

        if (buttonStableState == LOW)

        {

            riskLevel = (riskLevel + 1) % 5;

            manualRiskTest = true;

            manualRiskTestUntil = millis() + MANUAL_RISK_TEST_DURATION;

            buzzerSilenced = true;

            buzzerSilencedUntil = millis() + 10000UL;

            Serial.println();

            Serial.println("=== MANUAL RISK TEST ===");

            Serial.print("Risk Level: "); Serial.println(riskLevel);

            Serial.print("Risk Name: "); Serial.println(getRiskName(riskLevel));

            Serial.println("Selected risk is held for 5 seconds.");

            Serial.println("Buzzer silenced for 10 seconds.");

            updateRGB();

            updateDisplay();

            printSensorData();

        }

    }

    if (manualRiskTest && (long)(millis() - manualRiskTestUntil) >= 0)

    {

        manualRiskTest = false;

        Serial.println("Automatic risk monitoring resumed.");

    }

}

// =========================

// AUTOMATIC RISK CALCULATION

// =========================

void calculateRisk()

{

    int score = 0;

    if (temperatureC >= 60.0f)      score += 3;

    else if (temperatureC >= 45.0f) score += 2;

    else if (temperatureC >= 35.0f) score += 1;

    if (motionValue >= 8.0f)      score += 3;

    else if (motionValue >= 4.0f) score += 2;

    else if (motionValue >= 1.5f) score += 1;

    if (score > 4) score = 4;

    riskLevel = score;

}

// =========================

// SETUP

// =========================

void setup()

{

    Serial.begin(115200);

    delay(1000);

    Serial.println();

    Serial.println("================================");

    Serial.println("       FUELGUARD AI");

    Serial.println("   AUTOMATIC SAFETY SYSTEM");

    Serial.println("================================");

    pinMode(BUTTON_PIN, INPUT_PULLUP);

    pinMode(BUZZER_PIN, OUTPUT);

    pinMode(RED_PIN, OUTPUT);

    pinMode(GREEN_PIN, OUTPUT);

    pinMode(BLUE_PIN, OUTPUT);

    digitalWrite(BUZZER_PIN, LOW);

    setRGB(LOW, LOW, LOW);

    Wire.begin(SDA_PIN, SCL_PIN);

    if (!display.begin(SSD1306_SWITCHCAPVCC, OLED_ADDRESS))

    {

        Serial.println("OLED initialization failed!");

    }

    else

    {

        display.clearDisplay();

        display.setTextColor(SSD1306_WHITE);

        display.setTextSize(2);

        display.setCursor(10, 10);

        display.println("FuelGuard");

        display.setTextSize(1);

        display.setCursor(28, 38);

        display.println("AI SYSTEM");

        display.display();

        delay(1500);

    }

    if (!mpu.begin())

    {

        Serial.println("MPU6050 initialization failed!");

    }

    else

    {

        Serial.println("MPU6050 initialized.");

        mpu.setAccelerometerRange(MPU6050_RANGE_8_G);

        mpu.setGyroRange(MPU6050_RANGE_500_DEG);

        mpu.setFilterBandwidth(MPU6050_BAND_21_HZ);

    }

    temperatureSensor.begin();

    Serial.println("Temperature sensor initialized.");

    Serial.println("Button test: click to cycle risk 0 -> 1 -> 2 -> 3 -> 4 -> 0.");

    Serial.println("Automatic monitoring started.");

    updateRGB();

    updateDisplay();

}

// =========================

// MAIN LOOP

// =========================

void loop()

{

    checkButton();

    updateBuzzer();

    if (millis() - lastSensorRead >= SENSOR_INTERVAL)

    {

        lastSensorRead = millis();

        temperatureSensor.requestTemperatures();

        temperatureC = temperatureSensor.getTempCByIndex(0);

        if (temperatureC == DEVICE_DISCONNECTED_C)

        {

            temperatureC = 0.0f;

            Serial.println("Temperature sensor disconnected!");

        }

        sensors_event_t accel;

        sensors_event_t gyro;

        sensors_event_t temp;

        mpu.getEvent(&accel, &gyro, &temp);

        accelerationX = accel.acceleration.x;

        accelerationY = accel.acceleration.y;

        accelerationZ = accel.acceleration.z;

        const float totalAcceleration = sqrtf(

            accelerationX * accelerationX +

            accelerationY * accelerationY +

            accelerationZ * accelerationZ

        );

        motionValue = fabsf(totalAcceleration - 9.81f);

        // Do not overwrite the manually selected test risk during its 5-second window.

        if (!manualRiskTest)

        {

            calculateRisk();

        }

        updateRGB();

        updateDisplay();

        printSensorData();

    }

}
