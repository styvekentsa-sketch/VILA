import { existsSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

/** Uses the Chrome or Edge already installed, so nothing large is downloaded. */
export function openBrowser() {
  const executablePath = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  ].find((p) => p && existsSync(p))
  if (!executablePath) throw new Error('Chrome or Edge not found. Set CHROME_PATH.')
  return puppeteer.launch({ executablePath, headless: true, args: ['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'] })
}
