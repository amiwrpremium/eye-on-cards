# Game rules

Players choose five round rules; every other number is fixed, so scores stay comparable. The
numbers live in [`src/domain/rules.ts`](../src/domain/rules.ts).

## How a round works

<img src="screenshots/phone/light/shuffle.png" width="180" align="right" alt="The decks being shuffled">

1. All decks are shuffled together into one pile. The screen shows the pile riffling, with a
   riffle sound, for 1.6 seconds.
2. Cards are dealt one at a time. Each disappears when the next arrives, with a short blank in
   between, so a repeated card still looks new.
3. After the first few cards, a question comes every few cards, at random.
4. The player taps how many times the asked card has been played. In a mixed round, some
   questions instead show four cards and ask which has been played the most, or which hasn't
   been played yet.
5. At the end: the score, a skill score that takes out luck, the mistakes and every card in the
   order dealt.

<br clear="right">

## Round rules

<img src="screenshots/phone/light/settings.png" width="180" align="right" alt="The round rules in Settings">

All seven are in **Settings → Round**; Home shows a summary with a Change button. Each has an info
button that explains it. Best scores are kept separately for every exact combination.

| Rule                 | Buttons                                                              | Slider                             | Default |
| -------------------- | -------------------------------------------------------------------- | ---------------------------------- | ------- |
| Decks                | 1, 2, 3, 4                                                           | 1 to 8 decks                       | 1       |
| Shoe depth           | 50%, 75%, 100%                                                       | 25% to 100%, in steps of 5%        | 100%    |
| Speed                | Very fast 0.5 s, Fast 0.8 s, Normal 1.5 s, Slow 2.5 s, Very slow 4 s | 0.3 s to 10 s, in steps of 0.1 s   | Normal  |
| Answer time          | 3 s, 5 s, 8 s                                                        | 2 s to 15 s, in steps of 0.5 s     | 5 s     |
| First question after | 4, 8, 12 or 16 cards                                                 | 3 to 30 cards                      | 8       |
| Questions            | Often (every 2–3 cards), Normal (3–5), Rarely (5–8)                  | Two handles, anywhere from 1 to 10 | Normal  |
| Question types       | Counts (how many times), Mixed (counts and which of four cards)      |                                    | Counts  |

The buttons are shortcuts; the sliders under them set any value, and then no button is chosen.
Buttons and sliders all run from the smallest value on the left to the largest on the right.

- **Decks** go up to 8, a full casino shoe of 416 cards. Settings shows the round's number of
  cards beside "Decks". Eight decks at Normal speed deal for about 12 minutes, before questions.
- **Shoe depth** is how much of the shoe is dealt before the round ends. Below 100%, the round
  stops before the last cards, like a casino that reshuffles early, so the end of the shoe is no
  cue. Settings shows how many cards that is, such as "75%, 312 of 416 cards".
- **Speed** is how long each card stays on screen. Settings shows the seconds on each button and
  the chosen speed's name beside "Speed", or the exact time for a custom one. The shortest time,
  the fastest deal, is on the left. Every card is followed by a 0.25 s blank.
- **Answer time** is how long each question waits for an answer. Home shows it at the end of the
  questions summary, such as "5 s to answer".
- **First question after** starts at 3 cards: the last 2 dealt are never asked about, so fewer
  would leave nothing played to ask about.
- **Questions** sets the fewest and most cards between two questions; each gap is picked at random
  between them. Dragging one handle past the other pushes it along. With both handles together,
  every gap is the same, so the player knows when the next question is coming.

Roughly how many questions a round asks, with the first question after 8 cards:

| Decks | Cards | Often | Normal | Rarely |
| ----- | ----- | ----- | ------ | ------ |
| 1     | 52    | 18    | 12     | 7      |
| 2     | 104   | 39    | 25     | 15     |
| 3     | 156   | 60    | 38     | 23     |
| 4     | 208   | 81    | 51     | 31     |
| 5     | 260   | 101   | 64     | 39     |
| 6     | 312   | 122   | 77     | 47     |
| 7     | 364   | 143   | 90     | 55     |
| 8     | 416   | 164   | 103    | 63     |

<br clear="right">

## Choosing the question

<img src="screenshots/phone/light/question.png" width="180" align="right" alt="A question with answers 0 and 1">

- The first question comes after the chosen number of cards. Earlier, almost every answer would
  be 0.
- Then one every few cards, picked at random within the chosen range, so players can't tell when
  to pay attention.
- Never about the last 2 cards dealt. Remembering those tests nothing.
- A count question offers 0 up to the number of decks: 0 and 1 with one deck, 0 to 8 with eight.
  A card can't be played more times than there are decks, so more buttons would only be noise. A
  blind tap is right one time in decks + 1, and the skill score takes that out. Past five
  answers, the buttons go on two rows, so they stay big enough to tap on a phone.
- Right answers are spread evenly. At the start of a round, once the shoe is shuffled, the app
  plans every question's answer: questions with the fewest possible answers first, each taking
  the answer used least so far. One deck comes out within one of half and half; more decks come
  out within a couple of points of even.
- The card asked about can be one that hasn't been dealt yet (the answer is 0).

<br clear="right">

## Which-card questions

<img src="screenshots/phone/light/which-card.png" width="180" align="right" alt="Four cards: which has been played the most?">

With **Question types: Mixed**, about half the questions show four cards instead of one:

| Question                                       | The right card            | The other three                 |
| ---------------------------------------------- | ------------------------- | ------------------------------- |
| Which of these cards has been played the most? | Played more than each one | Each played fewer times         |
| Which of these cards hasn't been played yet?   | Not dealt so far          | Each dealt at least once so far |

- Tap the card, or press 1 to 4 for the cards from left to right. A blind tap is right one time
  in four.
- Planned with everything else when the round starts: which questions show four cards, about
  half; which of those ask "most" and which "not yet", about half each; and where the right card
  sits, spread evenly over the four places, so always tapping the same place scores badly.
- Only planned where the cards dealt by then allow one. Early on, "not yet" needs three cards
  already played; late in a one-deck round, "most" needs three cards still unplayed. Where
  neither fits, the question asks for a count.
- With many decks, every card has usually been dealt by the middle of the round, so "not yet"
  runs out and "most" takes its place: with eight decks, about 4 in 10 ask "not yet".
- None of the four is one of the last 2 cards dealt, the same as for counts.
- After the answer, each card shows how many times it had been played.

<br clear="right">

## Answering and scoring

<img src="screenshots/phone/light/results.png" width="180" align="right" alt="Results: score, mistakes and every card in order">

- You have the answer time from Settings, 5 seconds unless you change it. No answer, or an answer
  after the time is up, counts as wrong.
- Only the exact count, or the one right card, is right.
- The score is right answers out of all questions, as a whole percentage.
- Beside it, **skill** takes out luck: (score − chance) / (1 − chance), where chance is what
  tapping at random would score on the same questions: for a count, 1 in decks + 1, so 1 in 2
  with one deck, 1 in 5 with four and 1 in 9 with eight; 1 in 4 for a which-card question. A results line says what chance was for the round. 0% skill is no better
  than tapping at random, 100% is every answer right, and below 0 is worse than random.
- Mistakes are split into "said too few", "said too many", "wrong card" (in mixed rounds) and "no
  answer".
- The best score is kept for each exact combination of round rules, slider values included, so
  1.3 s per card has its own best apart from 1.5 s. Best scores from before answer time and shoe
  depth count as 5 seconds and the whole shoe, the only rules there were then.
- **How scores work**, behind the lightbulb on the results screen and on How to play, explains
  every number.
- Rounds that are stopped don't count.

| Decks | Right answers | Questions              | Chance | Score | Skill |
| ----- | ------------- | ---------------------- | ------ | ----- | ----- |
| 1     | 12 of 12      | 12 counts              | 50%    | 100%  | 100%  |
| 1     | 9 of 12       | 12 counts              | 50%    | 75%   | 50%   |
| 1     | 6 of 12       | 12 counts              | 50%    | 50%   | 0%    |
| 4     | 7 of 12       | 12 counts              | 20%    | 58%   | 48%   |
| 4     | 0 of 12       | 12 counts              | 20%    | 0%    | −25%  |
| 4     | 7 of 12       | 6 counts, 6 which-card | 23%    | 58%   | 46%   |

<br clear="right">

## Fair play

<img src="screenshots/phone/light/round-stopped.png" width="180" align="right" alt="Round stopped after leaving the app">

| Rule                                   | What it stops                                        |
| -------------------------------------- | ---------------------------------------------------- |
| No card history on screen              | Scrolling back to check what was dealt               |
| The deal runs by itself                | Pausing on a card to study it, or stepping back      |
| A few seconds to answer                | Checking notes or screenshots before answering       |
| Leaving the app or tab stops the round | Looking things up in another app mid-round           |
| Reloading starts a new shuffle         | Restarting to get a better position mid-round        |
| Every random draw is secure            | Predicting the rest of the shoe from the first cards |
| Right answers spread evenly            | Scoring well by always tapping the same number       |
| The right card's place spread evenly   | Scoring well by always tapping the same card place   |
| Skill beside the score                 | Mistaking lucky taps for memory                      |

A browser can't stop someone writing cards on paper or reading the app's code. With no accounts
and no leaderboard, that only fools the player. A public leaderboard would need a server that
deals the cards.

<br clear="right">
