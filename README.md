# BakaWatch

Maturitní práce — Android aplikace (Expo/React Native, SDK 58, TypeScript),
alternativní klient Bakalářů zaměřený na rozvrh. Podporuje se jen Bakaláři.

## Funkce (cíl práce)

- výběr školy (město → škola) a více nezávislých účtů
- offline cache posledních stažených dat
- oznámení o změnách rozvrhu i při zavřené aplikaci
- bezpečné uložení hesel v zabezpečeném úložišti zařízení

## Struktura

```
src/
  app/            expo-router screens
  baka/           logika rozvrhu (bez závislosti na React Native)
    bakalari-types.ts   typy odpovědi API
    timetable.ts         normalizeTimetable
    diff.ts               diffTimetable
    eventText.ts          describeEvent, buildNotices
    fixtures/              anonymizované vzorky odpovědí API
    __tests__/             Jest testy nad fixtures
  storage/        expo-secure-store + AsyncStorage wrappery (účty, cache)
  background/     expo-background-task / expo-task-manager definice úlohy
  screens/        obrazovky mimo app/ (pokud bude potřeba sdílet mezi routami)
```

## Vývoj

```bash
npm install
npm run typecheck   # tsc --noEmit
npm test             # jest nad src/baka
npm start            # expo start
```

## Bezpečnost

Nikdy necommitovat reálné access/refresh tokeny ani hesla. Jediná data
z Bakalářů, co patří do repozitáře, jsou anonymizované fixtures v
`src/baka/fixtures/`.
