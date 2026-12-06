#!/bin/bash
# One-time setup + deploy of RakshaSetu on Firebase (free Spark plan). Usage: bash setup.sh PROJECT_ID
set -e
P=${1:-rakshasetu-sant-web}
gcloud config set project $P
firebase projects:addfirebase $P || true
gcloud services enable firestore.googleapis.com firebasehosting.googleapis.com firebasevertexai.googleapis.com generativelanguage.googleapis.com
gcloud firestore databases create --location=asia-south1 --project=$P 2>/dev/null || true
APP=$(firebase apps:list WEB --project $P --json | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{const a=(JSON.parse(d).result||[])[0];console.log(a?a.appId:'')})")
if [ -z "$APP" ]; then firebase apps:create WEB RakshaSetu --project $P; APP=$(firebase apps:list WEB --project $P --json | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>console.log(JSON.parse(d).result[0].appId))"); fi
firebase apps:sdkconfig WEB $APP --project $P --json | node -e "
let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{
 const r=JSON.parse(d).result; const c=r.sdkConfig||r.fileContents&&JSON.parse(r.fileContents.match(/\{[\s\S]*\}/)[0]);
 const fs=require('fs'); const f='public/firebase-config.js';
 fs.writeFileSync(f, fs.readFileSync(f,'utf8').replace('export const FIREBASE_CONFIG = {};','export const FIREBASE_CONFIG = '+JSON.stringify(c)+';'));
 console.log('config written for', c.projectId);})"
firebase deploy --project $P --only hosting,firestore:rules
echo "LIVE: https://$P.web.app"
