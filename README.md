# House of Chance

A browser-based casino simulator. Play slots, blackjack, five-card draw poker, and roulette; build your floor through the GambleHouse, automate tables, then rebirth to unlock the Market Computer.

The floor supports up to five Lucky Penny slots and a separate $10 Double Down slot. The Warehouse page lets you store and restore Lucky Penny machines without resetting their shop price. Auto-Spinners on the floor and in storage roll every 3 seconds, wagering $5 per machine. DealerBots play blackjack and poker hands every 6 seconds. Slots and bots can win or lose, including offline for up to 8 hours.

Blackjack uses hit/stand decisions, poker is five-card draw, and the roulette wheel animates each spin. Roulette bets can be any amount up to your bankroll.
Typing `112212` at the end of the roulette bet field opens the admin panel, even if the default bet is still in the field. You can also open it by clicking the Floor page's "HOUSE OF CHANCE" footer label five times. The panel can adjust bankroll, slot level, Warehouse inventory, unlocks, reputation, and statistics, or restart your saved progress. Warehouse inventory controls do not add machines to the Floor. Only Lucky Penny slots can be stored; Double Down cannot be moved there.

## Run

Open `index.html` in a modern browser. Progress is saved locally in your browser.

The stock market is a fictional in-game market with prices that update every second; it does not connect to real financial markets.