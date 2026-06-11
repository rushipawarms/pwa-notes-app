#!/usr/bin/env node
/**
 * Run this script once to generate VAPID keys for Push Notifications.
 * Copy the output into server/.env
 *
 * Usage:  node generate-vapid-keys.js
 */

const webpush = require('web-push');
const vapidKeys = webpush.generateVAPIDKeys();

console.log('\n✅ VAPID Keys generated!\n');
console.log('Add these to your server/.env file:\n');
console.log(`VAPID_PUBLIC_KEY=${vapidKeys.publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${vapidKeys.privateKey}`);
console.log('\n⚠️  Keep the private key secret — never commit it to git!\n');
