# Game rules

Players choose four round rules; every other number is fixed, so scores stay comparable. The
numbers live in [`src/domain/rules.ts`](../src/domain/rules.ts).

## How a round works

<img src="screenshots/phone/light/shuffle.png" width="180" align="right" alt="The decks being shuffled">

1. All decks are shuffled together into one pile. The screen shows the pile riffling, with a
   riffle sound, for 1.6 seconds.
2. Cards are dealt one at a time. Each disappears when the next arrives, with a short blank in
   between, so a repeated card still looks new.
3. After the first few cards, a question comes every few cards, at random.
4. The player taps how many times the asked card has been played.
5. At the end: the score, the mistakes and every card in the order dealt.

<br clear="right">

## Round rules

<img src="screenshots/phone/light/settings.png" width="180" align="right" alt="The round rules in Settings">

All four are in **Settings → Round**; Home shows a one-line summary with a Change button. Best
scores are kept separately for every combination.

| Rule                 | Choices                                             | Default |
| -------------------- | --------------------------------------------------- | ------- |
| Decks                | 1, 2, 3, 4                                          | 1       |
| Speed                | Slow 2.5 s, Normal 1.5 s, Fast 0.8 s                | Normal  |
| First question after | 4, 8, 12 or 16 cards                                | 8       |
| Questions            | Often (every 2–3 cards), Normal (3–5), Rarely (5–8) | Normal  |

Every card is followed by a 0.25 s blank. Roughly how many questions a round asks, with the first
question after 8 cards:

| Decks | Cards | Often | Normal | Rarely |
| ----- | ----- | ----- | ------ | ------ |
| 1     | 52    | 18    | 12     | 7      |
| 2     | 104   | 39    | 25     | 15     |
| 3     | 156   | 60    | 38     | 23     |
| 4     | 208   | 81    | 51     | 31     |

<br clear="right">

## Choosing the question

<img src="screenshots/phone/light/question.png" width="180" align="right" alt="A question with answers 0 to 4">

- The first question comes after the chosen number of cards. Earlier, almost every answer would
  be 0.
- Then one every few cards, picked at random within the chosen range, so players can't tell when
  to pay attention.
- Never about the last 2 cards dealt. Remembering those tests nothing.
- Every question offers the same answers, 0 to 4, whatever the decks. The buttons don't give the
  deck count away, and a blind tap is right only one time in five.
- Right answers are spread evenly. At the start of a round, once the shoe is shuffled, the app
  plans every question's answer: questions with the fewest possible answers first, each taking
  the answer used least so far. One deck comes out within one of half and half; more decks come
  out within a couple of points of even.
- The card asked about can be one that hasn't been dealt yet (the answer is 0).

<br clear="right">

## Answering and scoring

<img src="screenshots/phone/light/results.png" width="180" align="right" alt="Results: score, mistakes and every card in order">

- You have 5 seconds. No answer, or an answer after the time is up, counts as wrong.
- Only the exact count is right.
- The score is right answers out of all questions, as a whole percentage.
- Mistakes are split into "said too few", "said too many" and "no answer".
- The best score is kept for each combination of round rules.
- Rounds that are stopped don't count.

<br clear="right">

## Fair play

<img src="screenshots/phone/light/round-stopped.png" width="180" align="right" alt="Round stopped after leaving the app">

| Rule                                   | What it stops                                        |
| -------------------------------------- | ---------------------------------------------------- |
| No card history on screen              | Scrolling back to check what was dealt               |
| The deal runs by itself                | Pausing on a card to study it, or stepping back      |
| 5 seconds to answer                    | Checking notes or screenshots before answering       |
| Leaving the app or tab stops the round | Looking things up in another app mid-round           |
| Reloading starts a new shuffle         | Restarting to get a better position mid-round        |
| Every random draw is secure            | Predicting the rest of the shoe from the first cards |
| Answers 0 to 4 whatever the decks      | Narrowing the answer down from the number of buttons |
| Right answers spread evenly            | Scoring well by always tapping the same number       |

A browser can't stop someone writing cards on paper or reading the app's code. With no accounts
and no leaderboard, that only fools the player. A public leaderboard would need a server that
deals the cards.

<br clear="right">
