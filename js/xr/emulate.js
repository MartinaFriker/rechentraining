// Test helper for the Mac: emulates a Quest 3 in the browser (IWER) when the
// page is opened with ?emulate=1. The device is exposed as window.xrDevice so
// controllers can be moved from the console.
const IWER_URL = 'https://cdn.jsdelivr.net/npm/iwer@2.8.0/build/iwer.module.js';

export async function installEmulator() {
  const { XRDevice, metaQuest3 } = await import(IWER_URL);
  const device = new XRDevice(metaQuest3);
  device.installRuntime({ forceInstall: true });
  window.xrDevice = device;
  return device;
}
