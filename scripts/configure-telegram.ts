import fs from 'node:fs';
import {telegramCall,BOT_COMMANDS} from '../server/telegram-api.ts';
const me=await telegramCall('getMe');
if(me.id!==9116991002||String(me.username).toLowerCase()!=='vaanibandhubot')throw Error('Unexpected Telegram bot identity');
const webhook=await telegramCall('getWebhookInfo');
if(process.argv.includes('--configure')){
 if(webhook.url)await telegramCall('deleteWebhook',{drop_pending_updates:false});
 await telegramCall('setMyName',{name:'VaaniBandhu'});
 await telegramCall('setMyDescription',{description:'Multilingual voice-first workforce coordination assistant.'});
 await telegramCall('setMyShortDescription',{short_description:'Speak in your language. Coordinate work without language barriers.'});
 await telegramCall('setMyCommands',{commands:BOT_COMMANDS});
}
const result={checkedAt:new Date().toISOString(),identity:{id:me.id,is_bot:me.is_bot,username:me.username,first_name:me.first_name},name:await telegramCall('getMyName'),description:await telegramCall('getMyDescription'),about:await telegramCall('getMyShortDescription'),commands:await telegramCall('getMyCommands'),webhook:await telegramCall('getWebhookInfo'),messagesSent:0,paidCalls:0};
fs.mkdirSync('artifacts/telegram',{recursive:true});fs.writeFileSync('artifacts/telegram/bot-verification.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
