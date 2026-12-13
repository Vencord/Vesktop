/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2023 Vendicated and Vencord contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { contextBridge, ipcRenderer, webFrame } from "electron/renderer";
import { isDiscordUrl } from "shared/utils/isDiscordUrl";

import { IpcEvents } from "../shared/IpcEvents";
import { VesktopNative } from "./VesktopNative";

function watchDiscordStartup() {
    return new Promise<string | undefined>(resolve => {
        let startupError: string | undefined;

        function recordError(message: string, filename: string, error: unknown) {
            const detail = error instanceof Error ? error.message : message.replace(/^Uncaught Error: /, "");
            if (
                detail === "Sentry successfully disabled" ||
                detail === "ResizeObserver loop completed with undelivered notifications." ||
                detail === "ResizeObserver loop limit exceeded"
            ) {
                return;
            }

            const stack = error instanceof Error ? error.stack : undefined;
            if (!filename && !stack) {
                return;
            }

            startupError ??= message;
        }

        function onError(event: ErrorEvent) {
            recordError(event.message, event.filename, event.error);
        }

        function onUnhandledRejection(event: PromiseRejectionEvent) {
            if (event.reason instanceof Error) {
                recordError(event.reason.message, "", event.reason);
            }
        }

        function onLoad() {
            window.setTimeout(() => {
                window.removeEventListener("error", onError);
                window.removeEventListener("unhandledrejection", onUnhandledRejection);

                const appMount = document.getElementById("app-mount");
                resolve(appMount?.childElementCount === 0 ? startupError : undefined);
            }, 10_000);
        }

        window.addEventListener("error", onError);
        window.addEventListener("unhandledrejection", onUnhandledRejection);

        if (document.readyState === "complete") {
            onLoad();
        } else {
            window.addEventListener("load", onLoad, { once: true });
        }
    });
}

async function loadRenderer() {
    // While sandboxed, Electron "polyfills" these APIs as local variables.
    // We have to pass them as arguments as they are not global
    Function("require", "process", ipcRenderer.sendSync(IpcEvents.GET_VENCORD_PRELOAD_SCRIPT))(require, process);

    const vencordScript = ipcRenderer.sendSync(IpcEvents.GET_VENCORD_RENDERER_SCRIPT);
    const hasVencord = await webFrame.executeJavaScript(`${vencordScript}\n;window.Vencord != null`);
    if (!hasVencord) {
        throw new Error("Vencord did not initialize window.Vencord");
    }

    await webFrame.executeJavaScript(ipcRenderer.sendSync(IpcEvents.GET_VESKTOP_RENDERER_SCRIPT));
}

async function checkDiscordStartup() {
    const error = await webFrame.executeJavaScript(`(${watchDiscordStartup.toString()})()`).catch(error => {
        console.error("Failed to check Discord startup:", error);
    });
    if (error) {
        throw new Error(error);
    }
}

// Electron also runs this preload on Chromium's error page while Vesktop retries the navigation.
if (window === window.top && isDiscordUrl(location.href)) {
    contextBridge.exposeInMainWorld("VesktopNative", VesktopNative);
    Promise.all([checkDiscordStartup(), loadRenderer()]).catch(error => {
        console.error("Failed to initialize the Vesktop renderer:", error);
        return ipcRenderer.invoke(IpcEvents.RENDERER_STARTUP_ERROR, String(error));
    });
}
