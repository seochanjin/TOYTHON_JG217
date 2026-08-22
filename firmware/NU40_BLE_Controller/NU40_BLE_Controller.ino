#include <bluefruit.h>

const uint8_t PIN_BUTTONS[] = {PIN_BUTTON1, PIN_BUTTON2, PIN_BUTTON3, PIN_BUTTON4};
const uint8_t PIN_LEDS[] = {PIN_LED1, PIN_LED2, PIN_LED3, PIN_LED4};
const uint8_t BUTTON_COUNT = 4;

const uint8_t LED_ON_LEVEL = LOW;
const uint8_t LED_OFF_LEVEL = HIGH;
const uint8_t LED_PWM_STEPS = 16;
const uint8_t LED_BRIGHTNESS_STEPS = 4;
const uint8_t RED_EFFECT_INDEX = 0;

BLEService gameService("7a4a0001-2d2d-4d5a-9c7a-217000000001");
BLECharacteristic buttonCharacteristic("7a4a0002-2d2d-4d5a-9c7a-217000000001");
BLECharacteristic healthCharacteristic("7a4a0003-2d2d-4d5a-9c7a-217000000001");
BLECharacteristic effectCharacteristic("7a4a0004-2d2d-4d5a-9c7a-217000000001");

uint8_t lastButtonMask = 0;
uint8_t healthValue = 4;
unsigned long lastNotifyMs = 0;
uint8_t effectTogglesRemaining = 0;
uint8_t effectMode = 0;
uint8_t effectLedIndex = 0;
unsigned long lastEffectMs = 0;
bool effectLedOn = false;
bool ledTargets[BUTTON_COUNT] = {false, false, false, false};
uint8_t pwmStep = 0;

void setup() {
  for (uint8_t i = 0; i < BUTTON_COUNT; i++) {
    pinMode(PIN_BUTTONS[i], INPUT_PULLUP);
    pinMode(PIN_LEDS[i], OUTPUT);
  }
  showHealth(healthValue);

  Bluefruit.begin(1, 0);
  Bluefruit.setName("TOYTHON-NU40");
  Bluefruit.Periph.setConnectCallback(connectCallback);
  Bluefruit.Periph.setDisconnectCallback(disconnectCallback);

  gameService.begin();

  buttonCharacteristic.setProperties(CHR_PROPS_READ | CHR_PROPS_NOTIFY);
  buttonCharacteristic.setPermission(SECMODE_OPEN, SECMODE_NO_ACCESS);
  buttonCharacteristic.setFixedLen(1);
  buttonCharacteristic.begin();
  buttonCharacteristic.write8(0);

  healthCharacteristic.setProperties(CHR_PROPS_READ | CHR_PROPS_WRITE);
  healthCharacteristic.setPermission(SECMODE_OPEN, SECMODE_OPEN);
  healthCharacteristic.setFixedLen(1);
  healthCharacteristic.setWriteCallback(healthWriteCallback);
  healthCharacteristic.begin();
  healthCharacteristic.write8(healthValue);

  effectCharacteristic.setProperties(CHR_PROPS_WRITE);
  effectCharacteristic.setPermission(SECMODE_OPEN, SECMODE_OPEN);
  effectCharacteristic.setFixedLen(1);
  effectCharacteristic.setWriteCallback(effectWriteCallback);
  effectCharacteristic.begin();

  startAdvertising();
}

void loop() {
  updateEffect();
  updateLedPwm();

  uint8_t mask = readButtonMask();
  unsigned long now = millis();

  if (mask != lastButtonMask && now - lastNotifyMs > 25) {
    lastButtonMask = mask;
    lastNotifyMs = now;
    buttonCharacteristic.write8(mask);
    if (Bluefruit.connected()) {
      buttonCharacteristic.notify8(mask);
    }
  }

  delay(1);
}

void updateEffect() {
  if (effectTogglesRemaining == 0) return;

  unsigned long now = millis();
  if (now - lastEffectMs < 85) return;

  lastEffectMs = now;
  effectLedOn = !effectLedOn;
  digitalWrite(PIN_LED1, effectLedOn ? LED_ON_LEVEL : LED_OFF_LEVEL);
  effectTogglesRemaining--;

  if (effectTogglesRemaining == 0) {
    effectMode = 0;
    effectLedOn = false;
    showHealth(healthValue);
  }
}

uint8_t readButtonMask() {
  uint8_t mask = 0;
  for (uint8_t i = 0; i < BUTTON_COUNT; i++) {
    if (digitalRead(PIN_BUTTONS[i]) == LOW) {
      mask |= (1 << i);
    }
  }
  return mask;
}

void showHealth(uint8_t value) {
  healthValue = min(value, BUTTON_COUNT);
  for (uint8_t i = 0; i < BUTTON_COUNT; i++) {
    ledTargets[i] = i >= (BUTTON_COUNT - healthValue);
  }
}

void updateLedPwm() {
  pwmStep = (pwmStep + 1) % LED_PWM_STEPS;
  for (uint8_t i = 0; i < BUTTON_COUNT; i++) {
    bool target = ledTargets[i];
    if (effectTogglesRemaining > 0 && i == effectLedIndex) {
      target = effectLedOn;
    }
    bool on = target && pwmStep < LED_BRIGHTNESS_STEPS;
    digitalWrite(PIN_LEDS[i], on ? LED_ON_LEVEL : LED_OFF_LEVEL);
  }
}

void healthWriteCallback(uint16_t conn_hdl, BLECharacteristic* chr, uint8_t* data, uint16_t len) {
  (void) conn_hdl;
  (void) chr;
  if (len > 0) {
    showHealth(data[0]);
    healthCharacteristic.write8(healthValue);
  }
}

void effectWriteCallback(uint16_t conn_hdl, BLECharacteristic* chr, uint8_t* data, uint16_t len) {
  (void) conn_hdl;
  (void) chr;
  if (len == 0) return;

  if (data[0] == 2) {
    effectMode = 2;
    effectLedIndex = RED_EFFECT_INDEX;
    effectTogglesRemaining = 8;
    lastEffectMs = 0;
    effectLedOn = false;
  } else if (data[0] >= 16 && data[0] < 16 + BUTTON_COUNT) {
    effectMode = 1;
    effectLedIndex = data[0] - 16;
    effectTogglesRemaining = 8;
    lastEffectMs = 0;
    effectLedOn = false;
  }
}

void startAdvertising() {
  Bluefruit.Advertising.stop();
  Bluefruit.Advertising.addFlags(BLE_GAP_ADV_FLAGS_LE_ONLY_GENERAL_DISC_MODE);
  Bluefruit.Advertising.addTxPower();
  Bluefruit.Advertising.addService(gameService);
  Bluefruit.ScanResponse.addName();
  Bluefruit.Advertising.restartOnDisconnect(true);
  Bluefruit.Advertising.setInterval(32, 244);
  Bluefruit.Advertising.setFastTimeout(30);
  Bluefruit.Advertising.start(0);
}

void connectCallback(uint16_t conn_hdl) {
  (void) conn_hdl;
  showHealth(healthValue);
}

void disconnectCallback(uint16_t conn_hdl, uint8_t reason) {
  (void) conn_hdl;
  (void) reason;
  showHealth(healthValue);
}
