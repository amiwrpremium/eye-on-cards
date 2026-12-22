# Game rules

One round deals the whole pile. Players choose only the number of decks and the speed; every
other number is fixed so scores stay comparable. The numbers live in
[`src/domain/rules.ts`](../src/domain/rules.ts).

## Decks

| Decks       | Cards | Answer buttons | Questions, about |
| ----------- | ----- | -------------- | ---------------- |
| 1 (default) | 52    | 0 – 1          | 12               |
| 2           | 104   | 0 – 2          | 25               |
| 3           | 156   | 0 – 3          | 38               |

## Speed

| Speed            | Card on screen | Blank gap after |
| ---------------- | -------------- | --------------- |
| Slow             | 2.5 s          | 0.25 s          |
| Normal (default) | 1.5 s          | 0.25 s          |
| Fast             | 0.8 s          | 0.25 s          |

## Choosing the question

- The first question comes after 8 cards. Any earlier and almost every answer would be 0.
- Then one every 3 to 5 cards, picked at random, so players can't tell when to pay attention.
- Never about the last 2 cards dealt. Remembering those tests nothing.
- Right answers are spread evenly across 0 up to the number of decks. At the start of a round,
  once the shoe is shuffled, the app plans every question's answer: questions with the fewest
  possible answers first, each taking the answer used least so far. One deck comes out within one
  of half and half; more decks come out within a couple of points of even. Tapping the same
  number every time scores badly.
- The card asked about can be one that hasn't been dealt yet (the answer is 0).

## Answering and scoring

- You have 5 seconds. No answer, or an answer after the time is up, counts as wrong.
- Only the exact count is right.
- The score is right answers out of all questions, as a whole percentage.
- Mistakes are split into "said too few", "said too many" and "no answer".
- The best score is kept for each combination of decks and speed.
- Rounds that are stopped don't count.

## Fair play

| Rule                                   | What it stops                                   |
| -------------------------------------- | ----------------------------------------------- |
| No card history on screen              | Scrolling back to check what was dealt          |
| The deal runs by itself                | Pausing on a card to study it, or stepping back |
| 5 seconds to answer                    | Checking notes or screenshots before answering  |
| Leaving the app or tab stops the round | Looking things up in another app mid-round      |
| Reloading starts a new shuffle         | Restarting to get a better position mid-round   |
| Shuffles use the secure random source  | Predicting the order from a known seed          |
| Right answers spread evenly            | Scoring well by always tapping the same number  |

A browser can't stop someone writing cards on paper or reading the app's code. With no accounts
and no leaderboard, that only fools the player. A public leaderboard would need a server that
deals the cards.
