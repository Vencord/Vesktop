/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2026 Vendicated and Vesktop contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

const DISCORD_HOSTNAMES = ["discord.com", "canary.discord.com", "ptb.discord.com"];

export function isDiscordUrl(url: string | URL) {
    const parsed = typeof url === "string" ? URL.parse(url) : url;
    return parsed?.protocol === "https:" && DISCORD_HOSTNAMES.includes(parsed.host);
}
