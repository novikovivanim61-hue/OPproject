export type GameCard =
  | { text: string; type: 'money'; amount: number }
  | { text: string; type: 'move'; targetIndex: number; collectGo: boolean }
  | { text: string; type: 'relative-move'; steps: number };

export const CHANCE_CARDS: readonly GameCard[] = [
  {
    text: 'Вирушайте на Старт (отримайте $200).',
    type: 'move',
    targetIndex: 0,
    collectGo: true,
  },
  {
    text: 'Вирушайте на вул. Хрещатик.',
    type: 'move',
    targetIndex: 39,
    collectGo: true,
  },
  {
    text: 'Поїздка на Південний вокзал.',
    type: 'move',
    targetIndex: 5,
    collectGo: true,
  },
  {
    text: 'Поверніться на 3 клітинки назад.',
    type: 'relative-move',
    steps: -3,
  },
  { text: 'Банк виплачує вам дивіденди $50.', type: 'money', amount: 50 },
  {
    text: 'Ви виграли конкурс програмістів! Отримайте $150.',
    type: 'money',
    amount: 150,
  },
  { text: 'Штраф за перевищення швидкості — $15.', type: 'money', amount: -15 },
  {
    text: 'Арешт! Вирушайте прямо у в’язницю.',
    type: 'move',
    targetIndex: 10,
    collectGo: false,
  },
];

export const CHEST_CARDS: readonly GameCard[] = [
  {
    text: 'Помилка банку на вашу користь — отримайте $200.',
    type: 'money',
    amount: 200,
  },
  { text: 'Повернення податків — отримайте $20.', type: 'money', amount: 20 },
  { text: 'Ви отримали спадщину $100.', type: 'money', amount: 100 },
  { text: 'Оплата послуг лікаря — сплатіть $50.', type: 'money', amount: -50 },
  {
    text: 'Оплата навчання в університеті — сплатіть $100.',
    type: 'money',
    amount: -100,
  },
  { text: 'Страховий внесок — сплатіть $50.', type: 'money', amount: -50 },
  {
    text: 'Вирушайте на Старт (отримайте $200).',
    type: 'move',
    targetIndex: 0,
    collectGo: true,
  },
  {
    text: 'Вирушайте у в’язницю!',
    type: 'move',
    targetIndex: 10,
    collectGo: false,
  },
];
