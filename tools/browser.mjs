// Shared headless browser launch for the tools: system Chrome with WebGPU (`CHROME` overrides its path) or Playwright WebKit.
import { chromium, webkit } from 'playwright-core';

export const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export const PORT = process.env.PORT || 5190;
const GPU = ['--enable-unsafe-webgpu', '--enable-features=Vulkan,WebGPU', '--use-angle=metal', '--ignore-gpu-blocklist'];
const UNCAPPED = ['--disable-gpu-vsync', '--disable-frame-rate-limit'];

// No test is ever heard: Chrome by its flag, every page by a dead end in place of the speakers (WebKit has no such flag)
const MUTE = () => {
  for (const C of new Set([window.AudioContext, window.webkitAudioContext])) {
    if (!C) continue;
    const of = Object.getOwnPropertyDescriptor((window.BaseAudioContext || C).prototype, 'destination') || Object.getOwnPropertyDescriptor(C.prototype, 'destination'), dead = new WeakMap();
    Object.defineProperty(C.prototype, 'destination', { configurable: true, get() {
      if (!dead.has(this)) { const g = this.createGain(); g.gain.value = 0; g.connect(of.get.call(this)); Object.defineProperty(g, 'maxChannelCount', { value: of.get.call(this).maxChannelCount }); dead.set(this, g); }
      return dead.get(this);
    } });
  }
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { this.muted = true; return play.call(this); };
};

// kind: 'chrome' | 'phone' (Chrome) | 'webkit'; uncapped: render as fast as possible
export const launch = async (kind = 'chrome', { uncapped = false } = {}) => {
  const browser = await (kind === 'webkit'
    ? webkit.launch()
    : chromium.launch({ executablePath: CHROME, headless: true, args: ['--mute-audio', ...GPU, ...(uncapped ? UNCAPPED : [])] }));
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (o) => { const c = await newContext(o); await c.addInitScript(MUTE); return c; };
  browser.newPage = async (o) => { const c = await browser.newContext(o), p = await c.newPage(); p.on('close', () => c.close().catch(() => {})); return p; };
  return browser;
};

// Page options: the phone emulation for 'phone', else the given desktop options.
export const pageOptions = (kind, desktop) => (kind === 'phone'
  ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
  : desktop);
