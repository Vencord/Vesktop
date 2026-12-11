/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2026 Vendicated and Vesktop contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { onceReady } from "@vencord/types/webpack";
import { FluxDispatcher } from "@vencord/types/webpack/common";
import { onIpcCommand } from "renderer/ipcCommands";
import { reactiveValue } from "renderer/reactiveState";
import { IpcCommands } from "shared/IpcEvents";
import type { KeybindStatus } from "shared/utils/keybind";

export const keybindStatus = reactiveValue<KeybindStatus | null>(null);

function updateStatus(status: KeybindStatus) {
    const hadPushToTalkBind = !!keybindStatus.value?.hasPushToTalkBind;
    keybindStatus.value = status;

    if (hadPushToTalkBind !== !!status.hasPushToTalkBind) {
        onceReady.then(() => FluxDispatcher.dispatch({ type: "VESKTOP_PTT_KEYBIND_CHANGED" }));
    }
}

onIpcCommand(IpcCommands.KEYBINDS_STATUS, updateStatus);
VesktopNative.keybinds.getStatus().then(status => {
    if (!keybindStatus.value) {
        updateStatus(status);
    }
});
