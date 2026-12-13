/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2023 Vendicated and Vencord contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { session, systemPreferences } from "electron";
import { isDiscordUrl } from "shared/utils/isDiscordUrl";

const DISCORD_PERMISSIONS = new Set([
    "clipboard-read",
    "clipboard-sanitized-write",
    "display-capture",
    "fullscreen",
    "media",
    "notifications",
    "speaker-selection"
]);

function isPermissionAllowed(
    permission: string,
    requestingUrl: string,
    isMainFrame: boolean,
    embeddingOrigin?: string
) {
    if (!isMainFrame) {
        return permission === "fullscreen" && !!embeddingOrigin && isDiscordUrl(embeddingOrigin);
    }

    return DISCORD_PERMISSIONS.has(permission) && isDiscordUrl(requestingUrl);
}

export function registerMediaPermissionsHandler() {
    session.defaultSession.setPermissionCheckHandler((_webContents, permission, requestingOrigin, details) => {
        // Electron can check notification access without a document or frame.
        if (permission === "notifications" && !details.requestingUrl) {
            return (
                isDiscordUrl(requestingOrigin) && (!details.embeddingOrigin || isDiscordUrl(details.embeddingOrigin))
            );
        }

        return isPermissionAllowed(permission, requestingOrigin, details.isMainFrame, details.embeddingOrigin);
    });

    session.defaultSession.setPermissionRequestHandler(async (webContents, permission, callback, details) => {
        const { requestingUrl, isMainFrame } = details;
        if (!isPermissionAllowed(permission, requestingUrl, isMainFrame, webContents.getURL())) {
            return callback(false);
        }

        let granted = true;

        if (process.platform === "darwin" && permission === "media" && "mediaTypes" in details) {
            if (details.mediaTypes?.includes("audio")) {
                granted &&= await systemPreferences.askForMediaAccess("microphone");
            }
            if (details.mediaTypes?.includes("video")) {
                granted &&= await systemPreferences.askForMediaAccess("camera");
            }
        }

        callback(granted);
    });
}
