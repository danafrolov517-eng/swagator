set -e
API=http://localhost:8080
IMG=../public/demo/outfit-03.jpg

login() {
  curl -s -X POST $API/api/auth/login -H 'content-type: application/json' \
    -d "{\"platform\":\"dev\",\"devUserId\":\"$1\"}" | python3 -c "import sys,json;print(json.load(sys.stdin)['token'])"
}

echo "== 1. Авторизация (dev-режим, имитация Telegram/VK) =="
TA=$(login alice); TB=$(login bob)
echo "alice token: ${TA:0:12}…  bob token: ${TB:0:12}…"

echo "== 2. Загрузка фото =="
URL=$(curl -s -X POST $API/api/uploads -H "authorization: Bearer $TA" -F "file=@$IMG")
echo "$URL"
PHOTO=$(echo "$URL" | python3 -c "import sys,json;print(json.load(sys.stdin)['url'])")

echo "== 3. Публикация лука =="
OUT=$(curl -s -X POST $API/api/outfits -H "authorization: Bearer $TA" -H 'content-type: application/json' \
  -d "{\"photoUrl\":\"$PHOTO\",\"items\":[\"techwear\",\"cargo\"],\"caption\":\"тестовый лук\"}")
echo "$OUT" | head -c 200; echo
OID=$(echo "$OUT" | python3 -c "import sys,json;print(json.load(sys.stdin)['outfit']['id'])")

echo "== 4. Голосование (bob оценивает alice) =="
curl -s -X POST $API/api/votes -H "authorization: Bearer $TB" -H 'content-type: application/json' \
  -d "{\"outfitId\":\"$OID\",\"style\":5,\"drip\":4,\"vibe\":5,\"clean\":4,\"verdict\":\"swag\"}"; echo

echo "== 5. Повторный голос заблокирован =="
curl -s -X POST $API/api/votes -H "authorization: Bearer $TB" -H 'content-type: application/json' \
  -d "{\"outfitId\":\"$OID\",\"style\":5,\"drip\":4,\"vibe\":5,\"clean\":4,\"verdict\":\"swag\"}"; echo

echo "== 6. Свой лук голосовать нельзя =="
curl -s -X POST $API/api/votes -H "authorization: Bearer $TA" -H 'content-type: application/json' \
  -d "{\"outfitId\":\"$OID\",\"style\":5,\"drip\":4,\"vibe\":5,\"clean\":4,\"verdict\":\"swag\"}"; echo

echo "== 7. Топ =="
curl -s "$API/api/leaderboard?by=overall" -H "authorization: Bearer $TA" | head -c 320; echo

echo "== 8. Кейс =="
curl -s -X POST $API/api/cases/open -H "authorization: Bearer $TA" -H 'content-type: application/json' \
  -d '{"caseId":"starter"}'; echo

echo "== 9. Тестовый платёж =="
ORDER=$(curl -s -X POST $API/api/orders -H "authorization: Bearer $TA" -H 'content-type: application/json' \
  -d '{"productId":"pack_500"}')
echo "$ORDER"
OID2=$(echo "$ORDER" | python3 -c "import sys,json;print(json.load(sys.stdin)['order']['id'])")
curl -s -X POST $API/api/orders/$OID2/confirm -H "authorization: Bearer $TA"; echo

echo "== 10. Кошелёк =="
curl -s $API/api/wallet -H "authorization: Bearer $TA" | python3 -c "import sys,json;d=json.load(sys.stdin);print('coins:',d['coins'],'inventory:',d['inventory'],'orders:',len(d['orders']))"
