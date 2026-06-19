#!/bin/sh
set -e
echo "Starting Socket.io server..."
node /app/server/src/index.js &
SERVER_PID=$!
echo "Starting SvelteKit..."
node /app/client/index.js &
CLIENT_PID=$!
trap "kill $SERVER_PID $CLIENT_PID; exit" INT TERM
wait
