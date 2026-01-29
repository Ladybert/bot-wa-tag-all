const qrcode = require('qrcode-terminal');
const { Boom } = require('@hapi/boom');

async function startBot() {
    // Dynamic Import untuk library yang menggunakan ESM
    const { 
        default: makeWASocket, 
        useMultiFileAuthState, 
        DisconnectReason,
        fetchLatestBaileysVersion
    } = await import('@whiskeysockets/baileys');

    const { state, saveCreds } = await useMultiFileAuthState('auth_info_baileys');
    const { version } = await fetchLatestBaileysVersion();

    const sock = makeWASocket({
        version,
        auth: state,
        printQRInTerminal: true,
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect, qr } = update;
        if (qr) qrcode.generate(qr, { small: true });
        
        if (connection === 'close') {
            const shouldReconnect = (new Boom(lastDisconnect.error))?.output?.statusCode !== DisconnectReason.loggedOut;
            if (shouldReconnect) startBot();
        } else if (connection === 'open') {
            console.log('Bot Berhasil Terhubung!');
        }
    });

    sock.ev.on('messages.upsert', async ({ messages }) => {
        const m = messages[0];
        if (!m.message || m.key.fromMe) return;

        const from = m.key.remoteJid;
        const isGroup = from.endsWith('@g.us');
        const body = m.message.conversation || m.message.extendedTextMessage?.text;

        // Script LOGIKA TAG ALL
        if (body === '!tagall' && isGroup) {
            const groupMetadata = await sock.groupMetadata(from);
            const participants = groupMetadata.participants;
            
            let teks = `*PESAN UNTUK SEMUA ANGGOTA*\n\n`;
            let mentions = [];

            for (let p of participants) {
                teks += `@${p.id.split('@')[0]} `;
                mentions.push(p.id);
            }

            await sock.sendMessage(from, { text: teks, mentions: mentions });
        }
    });
}

startBot();
