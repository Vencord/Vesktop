/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2023 Vendicated and Vencord contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { ipcMain, IpcMainEvent, IpcMainInvokeEvent, WebFrameMain } from "electron";
import { IpcEvents, UpdaterIpcEvents } from "shared/IpcEvents";
import { isDiscordUrl } from "shared/utils/isDiscordUrl";

export function validateSender(frame: WebFrameMain | null, event: string) {
    if (!frame) {
        throw new Error(`ipc[${event}]: No sender frame`);
    }

    const url = URL.parse(frame.url);
    if (!url) {
        throw new Error(`ipc[${event}]: Invalid sender URL`);
    }

    if (url.protocol === "vesktop:" && url.host === "static") {
        return;
    }

    if (!isDiscordUrl(url)) {
        throw new Error(`ipc[${event}]: Disallowed origin ${url.origin}`);
    }
}

export function handleSync(event: IpcEvents | UpdaterIpcEvents, cb: (e: IpcMainEvent, ...args: any[]) => any) {
    ipcMain.on(event, (e, ...args) => {
        validateSender(e.senderFrame, event);
        e.returnValue = cb(e, ...args);
    });
}

export function handle(event: IpcEvents | UpdaterIpcEvents, cb: (e: IpcMainInvokeEvent, ...args: any[]) => any) {
    ipcMain.handle(event, (e, ...args) => {
        validateSender(e.senderFrame, event);
        return cb(e, ...args);
    });
}
