/* Version history, newest first. Settings shows it in both languages.
   With every release, add an entry on top and change ?v= in index.html, so browsers fetch the new files. */
(function () {
  'use strict';
  const { tr } = window.I18n;
  window.CHANGELOG = [
    {
      v: '1.5',
      date: '2026-12-26',
      title: tr('Made to order'),
      groups: [
        [
          tr('New'),
          [
            tr('Orders: eight collectors ask for one exact card and pay more than it is worth, with no fee.'),
            tr('Wish list: press the gaps in your album. Those cards turn up a bit more often and you are told.'),
            tr('Errand runner, a level 4 upgrade: delivers your orders and buys what you want.'),
            tr('Progress: how much of the game you have completed, and what is closest.'),
            tr('Four new achievements. One of them replaces “New franchise”.'),
          ],
        ],
        [
          tr('Changed'),
          [tr('No more franchises: your game goes on as the game grows. If you had opened one, you keep its bonus.')],
        ],
        [tr('Fixed'), [tr('Lots bought from their own window show again what they were worth, with their buttons.')]],
      ],
    },
    {
      v: '1.4',
      date: '2026-12-25',
      title: tr('Familiar faces'),
      groups: [
        [
          tr('New'),
          [
            tr('Sellers remember you: treat them well and they ask for less; offend them and they stop haggling.'),
            tr('Now and then, a seller who likes you keeps a card for you.'),
            tr(
              'Most new fakes have something wrong in plain sight. Compare them with a genuine one and say what it is.',
            ),
            tr('Report the fakes you spot in the street market and earn reputation.'),
            tr('A new achievement: Trained eye.'),
          ],
        ],
        [
          tr('Improved'),
          [
            tr('The team is grouped by role, with what each group adds up to.'),
            tr('Stop the assistant with a switch, without losing its rules.'),
          ],
        ],
        [tr('Fixed'), [tr('In the back room, “By hand” no longer looks switched off.')]],
      ],
    },
    {
      v: '1.3.3',
      date: '2026-12-25',
      title: tr('Hands and head'),
      groups: [
        [
          tr('New'),
          [
            tr('Market sense, a level 5 upgrade: the assistant waits when a price is down and sells when it is up.'),
            tr('Steady hands and the Restoring kit: a slower marker, and then restoring with one press.'),
            tr('An icon tells you why the assistant leaves a card alone.'),
            tr('Pick several cards at once to list them, grade them or sell them as a bundle.'),
            tr('Price history for every creature, with an alert when it goes up or down 15%.'),
            tr('Download your game as a file, and go back to the previous session if something goes wrong.'),
            tr('Install the game and play it without a connection.'),
            tr('Keyboard shortcuts: press ? to see them.'),
            tr('Volume, text size and high contrast, in Settings.'),
          ],
        ],
        [
          tr('Improved'),
          [
            tr('The team fits on one screen, says what each person brings and compares before you train them.'),
            tr('The assistant can list graded cards, whatever they are worth.'),
            tr('Twice as many different listings in the street market.'),
          ],
        ],
        [
          tr('Fixed'),
          [
            tr('The assistant grades every card that reaches your value; it no longer displays them by mistake.'),
            tr('Cards you took back by hand and then graded were ignored by the assistant forever.'),
            tr('Trends no longer sticks out sideways on phones.'),
            tr('The tutorial can be finished with the keyboard alone.'),
          ],
        ],
      ],
    },
    {
      v: '1.3.2',
      date: '2026-12-25',
      title: tr('Settings in order'),
      groups: [
        [tr('New'), [tr('Turn off each notice on its own, in Settings.')]],
        [
          tr('Improved'),
          [
            tr('Settings is split into five sections, one at a time.'),
            tr('The inventory remembers its filter and order when you reload.'),
          ],
        ],
        [
          tr('Fixed'),
          [tr('On phones, the Settings button no longer drops to a second line when you have a lot of cash.')],
        ],
      ],
    },
    {
      v: '1.3.1',
      date: '2026-12-25',
      title: tr('Everything in its place'),
      groups: [
        [
          tr('Improved'),
          [
            tr('Upgrades shows how far you are from the next level, and folds away what you already own.'),
            tr('The pause notice sits at the bottom and no longer moves the page.'),
            tr('Tidier kiosk, street market, trends, showcase, back room and achievements.'),
            tr('Page titles match the menu.'),
            tr('Shop window sales now say the card was yours.'),
          ],
        ],
        [tr('Fixed'), [tr('Binder spines take the colour of each look.')]],
      ],
    },
    {
      v: '1.3.0',
      date: '2026-12-25',
      title: tr('The assistant'),
      groups: [
        [
          tr('New'),
          [
            tr('Inventory assistant, a level 4 upgrade: it grades, displays, sells and recycles by your rules.'),
            tr('Choose what to keep: one of each card, graded ones, from a rarity up or from a value up.'),
            tr('Mute button at the top, next to Settings.'),
          ],
        ],
        [
          tr('Improved'),
          [
            tr('The team no longer sends you notices, and its stock shows how much room it has.'),
            tr('Inventory cards line up with each other.'),
            tr('Cards you list or send for grading leave the list at once.'),
            tr('You can turn off the warning about grading cheap cards.'),
          ],
        ],
        [
          tr('Fixed'),
          [tr('An old tab left open could save over your progress. Now only the last tab you open keeps playing.')],
        ],
      ],
    },
    {
      v: '1.2.2',
      date: '2026-12-25',
      title: tr('Clear accounts'),
      groups: [
        [
          tr('Fixed'),
          [
            tr('Buttons no longer ignore a click when something sells at that very moment.'),
            tr('Lists keep still under the pointer, so you never act on the wrong card.'),
            tr('The bid ceiling at the Magpie only appears once you own the upgrade.'),
            tr('A market that opens has listings from the first moment.'),
            tr('Lots open under the name they were sold with.'),
            tr('Days no longer go by while you are not playing, and they end at night, not in the small hours.'),
            tr('What the team buys stays in the team stock. The appraiser grades those cards, never yours.'),
            tr('Screen readers say each card once it is face up.'),
            tr('The Search party achievement counts as soon as you type in a search bar.'),
          ],
        ],
        [
          tr('Improved'),
          [
            tr('Your net worth shows what it is made of, and the end of day why it changed.'),
            tr('Margins and net results already take off the selling fee.'),
            tr('The inventory says which cards are hidden and where they are.'),
            tr('Filling the shop window tells you when there is nothing to put in it.'),
            tr('Grading asks first when it costs more than the card is worth.'),
            tr('Fakes you have found out can be recycled for a little money or destroyed for a little reputation.'),
            tr('Change the price of all your listings at once.'),
            tr('Goals show how far along you are, and the numbers in the menu say what they stand for.'),
            tr('A page explains what a grade depends on and what each one is worth.'),
            tr('Notices can be closed, and the end of day collects your money with one click.'),
          ],
        ],
      ],
    },
    {
      v: '1.2.1',
      date: '2026-12-25',
      title: tr('Settings, tidied up'),
      groups: [
        [
          tr('Improved'),
          [
            tr('New Settings page, with your three games in sight.'),
            tr('Six new themes: Trainer, Sunset, Forest, Ocean, Retro console and Bubblegum.'),
            tr('A clearer end of day: how it went, the sale of the day and what to do next.'),
            tr(
              'Reveal every finished grade at once. It costs a little per card, and three upgrades bring it down to nothing.',
            ),
            tr('After an update, the game tells you what has changed.'),
            tr('The grading houses sit above the details of each card.'),
            tr("Your team's strategy and rules can be changed while paused."),
          ],
        ],
      ],
    },
    {
      v: '1.2',
      date: '2026-12-25',
      title: tr('The players speak'),
      groups: [
        [
          tr('New'),
          [
            tr('Side menu with every section one click away, and a red mark wherever something needs you.'),
            tr('Each day ends with a summary: sales, profit, best sale and where your reputation came from.'),
            tr('Ready-made strategies for your team, and two positions at level 2.'),
            tr('“List everything” at the percentage you choose. It can remember it and stop asking.'),
            tr('Dart now makes printing errors that collectors pay for, and a new achievement goes with them.'),
            tr('This version history.'),
          ],
        ],
        [
          tr('Improved'),
          [
            tr(
              'Market and inventory filters sit at the side, left or right, with new ones for price, rarity and missing cards.',
            ),
            tr('Graded cards look like real capsules, and each grading house has its own logo and name.'),
            tr('Accounts with the grading houses can be opened from their own page.'),
            tr('Achievements show how far along you are, and Statistics has a new look.'),
            tr('The shop window says how many cards you will sell per minute instead of counting visits.'),
            tr('Reputation explains how it is earned and what it unlocks next.'),
          ],
        ],
        [
          tr('Fixed'),
          [
            tr('Pausing now really stops everything: no buying, selling or bidding until you resume.'),
            tr('Pack odds and prices are now the real ones. Packs cost more at high levels.'),
            tr('Packs no longer give away what is inside before you flip the cards.'),
            tr('Notices show on top of open windows.'),
            tr('Rivals scared off an auction stay out, and a buyout you cannot afford no longer costs you your bid.'),
            tr('Away earnings only count the sellers you have now.'),
          ],
        ],
      ],
    },
    {
      v: '1.1',
      date: '2026-12-25',
      title: tr('Three games at once'),
      groups: [[tr('New'), [tr('Three save slots, each with its own level, album and team.')]]],
    },
    {
      v: '1.0',
      date: '2026-12-25',
      title: tr('Opening day'),
      groups: [
        [
          tr('New'),
          [
            tr('Market, haggling, grading, auctions, shop, team and a 72-creature album.'),
            tr('Guided tutorial, pause, day and night modes, in English and Spanish.'),
          ],
        ],
      ],
    },
  ];
})();
