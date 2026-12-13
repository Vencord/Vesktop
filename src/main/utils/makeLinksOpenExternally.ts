/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2023 Vendicated and Vencord contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { BrowserWindow, shell, WindowOpenHandlerResponse } from "electron";
import { isDiscordUrl } from "shared/utils/isDiscordUrl";

import { Settings } from "../settings";
import { createOrFocusPopup, setupPopout } from "./popout";
import { execSteamURL, isDeckGameMode, steamOpenURL } from "./steamOS";

const EXTERNAL_WINDOW: WindowOpenHandlerResponse = {
    action: "allow",
    overrideBrowserWindowOptions: {
        webPreferences: {
            preload: undefined,
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true
        }
    }
};

function isWebUrl(url: string) {
    const protocol = URL.parse(url)?.protocol;
    return protocol === "https:" || protocol === "http:";
}

function guardNavigation(win: BrowserWindow, allow: (url: string) => boolean, onBlocked?: (url: string) => void) {
    const onNavigate = (event: Electron.Event<{ url: string; isMainFrame: boolean }>) => {
        if (!event.isMainFrame || allow(event.url)) {
            return;
        }

        event.preventDefault();
        onBlocked?.(event.url);
    };

    win.webContents.on("will-navigate", onNavigate);
    win.webContents.on("will-redirect", onNavigate);
}

function guardExternalWindow(win: BrowserWindow) {
    guardNavigation(win, isWebUrl);
    win.webContents.setWindowOpenHandler(({ url }) => {
        if (isWebUrl(url)) {
            return EXTERNAL_WINDOW;
        }
        return { action: "deny" };
    });
    win.webContents.on("did-create-window", guardExternalWindow);
}

function handleExternalUrl(url: string, protocol = URL.parse(url)?.protocol): WindowOpenHandlerResponse {
    switch (protocol) {
        case "http:":
        case "https:":
            if (Settings.store.openLinksWithElectron) {
                return EXTERNAL_WINDOW;
            }
        // eslint-disable-next-line no-fallthrough
        case "mailto:":
        case "spotify:":
            if (isDeckGameMode) {
                steamOpenURL(url);
            } else {
                shell.openExternal(url);
            }
            break;
        case "steam:":
            if (isDeckGameMode) {
                execSteamURL(url);
            } else {
                shell.openExternal(url);
            }
            break;
    }

    return { action: "deny" };
}

function isDiscordPopout(url: URL, frameName: string) {
    return frameName.startsWith("DISCORD_") && url.pathname === "/popout" && isDiscordUrl(url);
}

export function guardDiscordWindow(win: BrowserWindow) {
    guardNavigation(win, isDiscordUrl, handleExternalUrl);
    makeLinksOpenExternally(win);
}

export function makeLinksOpenExternally(win: BrowserWindow) {
    win.webContents.setWindowOpenHandler(({ url, frameName, features }) => {
        const parsed = URL.parse(url);
        if (!parsed) {
            return { action: "deny" };
        }

        if (isDiscordPopout(parsed, frameName)) {
            return createOrFocusPopup(frameName, features);
        }

        if (url === "about:blank") {
            return EXTERNAL_WINDOW;
        }

        // Drop the static temp page Discord web loads for the connections popout
        if (frameName === "authorize" && parsed.searchParams.get("loading") === "true") {
            return { action: "deny" };
        }

        return handleExternalUrl(url, parsed.protocol);
    });

    win.webContents.on("did-create-window", (child, { url, frameName }) => {
        const parsed = URL.parse(url);
        if (parsed && isDiscordPopout(parsed, frameName)) {
            setupPopout(child, frameName);
            guardDiscordWindow(child);
        } else {
            guardExternalWindow(child);
        }
    });
}
