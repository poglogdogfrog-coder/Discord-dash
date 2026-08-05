import { Client, GatewayIntentBits } from 'discord.js';
import dotenv from 'dotenv';

// Shop Bot Template (discord.js)
// This is a minimal template demonstrating how the bot will call the central API for shop commands.

dotenv.config();

const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent] });

client.on('ready', () => {
  console.log(`Shop bot logged in as ${client.user?.tag}`);
});

client.on('messageCreate', async (message) => {
  if (message.author.bot) return;
  const content = message.content.trim();
  if (content === '!shop') {
    // Call backend API to list items (assumes BOT_API_TOKEN env var)
    // In production, use a proper HTTP client and authentication
    message.channel.send('Shop: https://your-dashboard.example/shop');
  }
  if (content.startsWith('!buy')) {
    const parts = content.split(' ');
    const sku = parts[1];
    if (!sku) return message.reply('Usage: !buy <sku>');
    // In a real bot: call the backend /shop/purchase endpoint with user auth
    message.reply(`Request to buy ${sku} received. Please complete purchase in the dashboard.`);
  }
});

if (process.env.SHOP_BOT_TOKEN) {
  client.login(process.env.SHOP_BOT_TOKEN).catch(err => console.error('Bot login failed', err));
} else {
  console.log('SHOP_BOT_TOKEN not set. Bot will not login in this template.');
}
