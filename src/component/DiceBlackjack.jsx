import React, { useEffect, useMemo, useReducer, useRef } from "react";
import "./dice.css";

const STARTING_BALANCE = 1000;
const MAX_SCORE = 21;
const MAX_BET = 100000;
const REGULAR_WIN_RETURN_MULTIPLIER = 2;
const HIT_21_RETURN_MULTIPLIER = 2.5;
const ROLL_ANIMATION_MS = 700;
const ROLL_FRAME_MS = 90;
const DEALER_ROLL_PAUSE_MS = 250;
// Which of a die's nine positions, read left to right, hold a pip
const PIPS = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

/** Blank until it has been rolled. */
function Die({ value }) {
  return (
    <svg className="die" viewBox="0 0 60 60" aria-hidden="true">
      <rect x="1" y="1" width="58" height="58" rx="12" />
      {(PIPS[value] ?? []).map((position) => (
        <circle
          key={position}
          cx={15 + (position % 3) * 15}
          cy={15 + Math.floor(position / 3) * 15}
          r="5.5"
        />
      ))}
    </svg>
  );
}

function rollTwoDice() {
  const die1 = Math.floor(Math.random() * 6) + 1;
  const die2 = Math.floor(Math.random() * 6) + 1;

  return {
    dice: [die1, die2],
    total: die1 + die2,
  };
}

function getRandomDieValue() {
  return Math.floor(Math.random() * 6) + 1;
}

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function createRollId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

async function runDealerTurn({ getState, dispatch, maxScore, pauseMs }) {
  const current = getState();
  if (
    !(
      current.dealerTotal < current.playerTotal &&
      current.dealerTotal <= maxScore
    )
  ) {
    return;
  }

  const roll = await runRollAnimation((dice) => {
    dispatch({ type: ACTIONS.SET_DEALER_DISPLAY, payload: { dice } });
  });
  dispatch({ type: ACTIONS.DEALER_ROLL_DONE, payload: { roll } });

  const afterRoll = getState().dealerTotal + roll.total;
  if (afterRoll > maxScore) {
    return;
  }

  await sleep(pauseMs);
  await runDealerTurn({ getState, dispatch, maxScore, pauseMs });
}

function runRollAnimation(updateDisplayDice) {
  return new Promise((resolve) => {
    const startedAt = Date.now();

    const timer = setInterval(() => {
      updateDisplayDice([getRandomDieValue(), getRandomDieValue()]);

      if (Date.now() - startedAt >= ROLL_ANIMATION_MS) {
        clearInterval(timer);
        const finalRoll = rollTwoDice();
        updateDisplayDice(finalRoll.dice);
        resolve(finalRoll);
      }
    }, ROLL_FRAME_MS);
  });
}

const ACTIONS = {
  PLAYER_ROLL_START: "PLAYER_ROLL_START",
  PLAYER_ROLL_DONE: "PLAYER_ROLL_DONE",
  DEALER_START: "DEALER_START",
  DEALER_ROLL_DONE: "DEALER_ROLL_DONE",
  DEALER_END: "DEALER_END",
  UPDATE_BET_INPUT: "UPDATE_BET_INPUT",
  PLACE_BET: "PLACE_BET",
  CLEAR_BET: "CLEAR_BET",
  REFILL_BALANCE: "REFILL_BALANCE",
  SET_PLAYER_DISPLAY: "SET_PLAYER_DISPLAY",
  SET_DEALER_DISPLAY: "SET_DEALER_DISPLAY",
  RESET: "RESET",
};

const INITIAL_STATE = {
  playerTotal: 0,
  dealerTotal: 0,
  playerRolls: [],
  dealerRolls: [],
  playerDisplayDice: [null, null],
  dealerDisplayDice: [null, null],
  isPlayerRolling: false,
  isDealerRolling: false,
  phase: "player",
  result: "",
  playerWins: 0,
  dealerWins: 0,
  ties: 0,
  balance: STARTING_BALANCE,
  betInput: 50,
  currentBet: 0,
};

function BalanceAndPayout({
  balance,
  currentBet,
  canRefill,
  onRefill,
  regularProfit,
  hit21Profit,
}) {
  return (
    <>
      <div className="play-stats">
        <span>
          Balance: <strong>${balance}</strong>
        </span>
        <span>
          Current bet: <strong>${currentBet}</strong>
        </span>
      </div>
      {canRefill && (
        <button type="button" onClick={onRefill}>
          Refill $1000
        </button>
      )}
      <p className="play-help">
        A win pays 1:1, and exactly 21 pays 3:2.
        {regularProfit > 0 &&
          ` With this bet: +$${regularProfit}, or +$${hit21Profit} for 21.`}
      </p>
    </>
  );
}

function BetControls({
  betInput,
  canManageBet,
  canPlaceBet,
  canClearBet,
  currentBet,
  onBetInputChange,
  onPlaceBet,
  onClearBet,
  placeBetRef,
}) {
  return (
    <div className="play-actions">
      <label htmlFor="bet-input">Bet amount</label>
      <input
        id="bet-input"
        type="number"
        min="1"
        max={MAX_BET}
        step="1"
        value={betInput}
        onChange={onBetInputChange}
        disabled={!canManageBet || currentBet > 0}
      />
      <button
        type="button"
        ref={placeBetRef}
        onClick={onPlaceBet}
        disabled={!canPlaceBet}
      >
        Place bet
      </button>
      <button type="button" onClick={onClearBet} disabled={!canClearBet}>
        Cancel bet
      </button>
    </div>
  );
}

function Hand({ name, total, rolls, dice }) {
  return (
    <div className="hand">
      <h2>{name}</h2>
      <div className="hand-total">{total}</div>
      <div className="hand-dice">
        <Die value={dice[0]} />
        <Die value={dice[1]} />
      </div>
      <div className="lede">
        {rolls} {rolls === 1 ? "roll" : "rolls"}
      </div>
    </div>
  );
}

function MatchupPanel({
  playerTotal,
  dealerTotal,
  playerRolls,
  dealerRolls,
  playerDisplayDice,
  dealerDisplayDice,
  latestPlayerRoll,
  latestDealerRoll,
}) {
  return (
    <div className="dice-table">
      <Hand
        name="Player"
        total={playerTotal}
        rolls={playerRolls.length}
        dice={[0, 1].map(
          (i) => playerDisplayDice[i] ?? latestPlayerRoll?.dice?.[i],
        )}
      />
      <Hand
        name="Dealer"
        total={dealerTotal}
        rolls={dealerRolls.length}
        dice={[0, 1].map(
          (i) => dealerDisplayDice[i] ?? latestDealerRoll?.dice?.[i],
        )}
      />
    </div>
  );
}

function RollHistory({ title, rolls }) {
  return (
    <div>
      <h2>{title}</h2>
      {rolls.length === 0 ? (
        <p>No rolls yet.</p>
      ) : (
        <ul>
          {rolls.map((roll, index) => (
            <li key={roll.id}>
              Roll {index + 1}: [{roll.dice[0]}, {roll.dice[1]}] = {roll.total}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function settleBet(state, outcome) {
  if (state.currentBet <= 0) {
    return {
      balance: state.balance,
      currentBet: 0,
    };
  }

  if (outcome === "player21") {
    return {
      balance: state.balance + state.currentBet * HIT_21_RETURN_MULTIPLIER,
      currentBet: 0,
    };
  }

  if (outcome === "player") {
    return {
      balance: state.balance + state.currentBet * REGULAR_WIN_RETURN_MULTIPLIER,
      currentBet: 0,
    };
  }

  if (outcome === "tie") {
    return {
      balance: state.balance + state.currentBet,
      currentBet: 0,
    };
  }

  return {
    balance: state.balance,
    currentBet: 0,
  };
}

function reducer(state, action) {
  switch (action.type) {
    case ACTIONS.PLAYER_ROLL_START:
      return { ...state, isPlayerRolling: true };
    case ACTIONS.PLAYER_ROLL_DONE: {
      const nextTotal = state.playerTotal + action.payload.roll.total;
      const nextState = {
        ...state,
        isPlayerRolling: false,
        playerTotal: nextTotal,
        playerRolls: [
          ...state.playerRolls,
          { ...action.payload.roll, id: createRollId() },
        ],
      };

      if (nextTotal === MAX_SCORE) {
        const settled = settleBet(state, "player21");
        return {
          ...nextState,
          result: "Player hits 21. Bonus payout win.",
          phase: "finished",
          playerWins: state.playerWins + 1,
          ...settled,
        };
      }

      if (nextTotal > MAX_SCORE) {
        const settled = settleBet(state, "dealer");
        return {
          ...nextState,
          result: "Player busts over 21. Dealer wins.",
          phase: "finished",
          dealerWins: state.dealerWins + 1,
          ...settled,
        };
      }

      return nextState;
    }
    case ACTIONS.DEALER_START:
      return {
        ...state,
        phase: "dealer",
        isDealerRolling: true,
        dealerTotal: 0,
        dealerRolls: [],
      };
    case ACTIONS.DEALER_ROLL_DONE:
      return {
        ...state,
        dealerTotal: state.dealerTotal + action.payload.roll.total,
        dealerRolls: [
          ...state.dealerRolls,
          { ...action.payload.roll, id: createRollId() },
        ],
      };
    case ACTIONS.DEALER_END: {
      const settled = settleBet(state, action.payload.winner);
      return {
        ...state,
        isDealerRolling: false,
        phase: "finished",
        result: action.payload.result,
        playerWins:
          state.playerWins + (action.payload.winner === "player" ? 1 : 0),
        dealerWins:
          state.dealerWins + (action.payload.winner === "dealer" ? 1 : 0),
        ties: state.ties + (action.payload.winner === "tie" ? 1 : 0),
        ...settled,
      };
    }
    case ACTIONS.UPDATE_BET_INPUT:
      return {
        ...state,
        betInput: action.payload.value,
      };
    case ACTIONS.PLACE_BET:
      return {
        ...state,
        balance: state.balance - action.payload.amount,
        currentBet: action.payload.amount,
      };
    case ACTIONS.CLEAR_BET:
      return {
        ...state,
        balance: state.balance + state.currentBet,
        currentBet: 0,
      };
    case ACTIONS.REFILL_BALANCE:
      return {
        ...state,
        balance: STARTING_BALANCE,
      };
    case ACTIONS.SET_PLAYER_DISPLAY:
      return { ...state, playerDisplayDice: action.payload.dice };
    case ACTIONS.SET_DEALER_DISPLAY:
      return { ...state, dealerDisplayDice: action.payload.dice };
    case ACTIONS.RESET:
      return {
        ...INITIAL_STATE,
        playerWins: state.playerWins,
        dealerWins: state.dealerWins,
        ties: state.ties,
        balance: state.balance + state.currentBet,
      };
    default:
      return state;
  }
}

function DiceBlackjack() {
  const [state, dispatch] = useReducer(reducer, INITIAL_STATE);
  const stateRef = useRef(state);
  stateRef.current = state;

  const canPlayerRoll =
    state.phase === "player" &&
    !state.result &&
    !state.isPlayerRolling &&
    state.currentBet > 0;
  const canStand =
    state.phase === "player" &&
    state.playerRolls.length > 0 &&
    !state.result &&
    !state.isPlayerRolling &&
    !state.isDealerRolling;
  const latestPlayerRoll = state.playerRolls[state.playerRolls.length - 1];
  const latestDealerRoll = state.dealerRolls[state.dealerRolls.length - 1];
  const canManageBet =
    state.phase === "player" &&
    state.playerRolls.length === 0 &&
    !state.isPlayerRolling &&
    !state.isDealerRolling &&
    !state.result;
  const normalizedBetInput = Number.isFinite(Number(state.betInput))
    ? Math.min(MAX_BET, Math.floor(Number(state.betInput)))
    : 0;
  const canPlaceBet =
    canManageBet &&
    state.currentBet === 0 &&
    normalizedBetInput > 0 &&
    normalizedBetInput <= MAX_BET &&
    normalizedBetInput <= state.balance;
  const canClearBet = canManageBet && state.currentBet > 0;
  const canRefill = state.balance <= 0 && state.currentBet === 0;
  const activeBet =
    state.currentBet > 0 ? state.currentBet : normalizedBetInput;
  const regularProfit = activeBet > 0 ? activeBet : 0;
  const hit21Profit = activeBet > 0 ? activeBet * 1.5 : 0;

  const statusText = useMemo(() => {
    if (state.result) {
      return state.phase === "finished" && state.dealerRolls.length > 0
        ? `${state.result} You have ${state.playerTotal}, dealer has ${state.dealerTotal}.`
        : `${state.result} You have ${state.playerTotal}.`;
    }

    if (state.phase === "player") {
      if (state.playerRolls.length === 0) {
        if (state.currentBet <= 0) {
          if (state.balance <= 0) {
            return "No balance left. Refill to keep playing.";
          }
          return "Place your bet to start the round.";
        }
        return "Player turn: Roll 2 dice to start.";
      }

      if (state.isPlayerRolling) {
        return "Player is rolling...";
      }

      const [die1, die2] = state.playerRolls[state.playerRolls.length - 1].dice;
      return `You rolled ${die1} and ${die2}, total ${state.playerTotal}. Roll again or stand.`;
    }

    if (state.phase === "dealer") {
      return "Dealer is rolling...";
    }

    return "Dealer turn complete.";
  }, [state]);

  // Playing a round disables the very button that was just pressed, which drops
  // keyboard focus back to the top of the page. Move it to the next step.
  const placeBetRef = useRef(null);
  const rollRef = useRef(null);
  const newGameRef = useRef(null);
  const lastFocusedRef = useRef(null);
  useEffect(() => {
    const last = lastFocusedRef.current;
    if (!last || (last.isConnected && !last.disabled)) return;
    const active = document.activeElement;
    if (active !== document.body && active !== last) return;
    [rollRef, placeBetRef, newGameRef]
      .map((ref) => ref.current)
      .find((button) => !button.disabled)
      ?.focus();
  });

  const handlePlayerRoll = async () => {
    if (!canPlayerRoll) {
      return;
    }

    dispatch({ type: ACTIONS.PLAYER_ROLL_START });
    const roll = await runRollAnimation((dice) => {
      dispatch({ type: ACTIONS.SET_PLAYER_DISPLAY, payload: { dice } });
    });
    dispatch({ type: ACTIONS.PLAYER_ROLL_DONE, payload: { roll } });
  };

  const handleBetInputChange = (e) => {
    const rawValue = e.target.value;
    const numericValue = Math.min(MAX_BET, Math.max(0, Number(rawValue) || 0));
    dispatch({
      type: ACTIONS.UPDATE_BET_INPUT,
      payload: { value: numericValue },
    });
  };

  const handlePlaceBet = () => {
    if (!canPlaceBet) {
      return;
    }

    dispatch({
      type: ACTIONS.PLACE_BET,
      payload: { amount: normalizedBetInput },
    });
  };

  const handleClearBet = () => {
    if (!canClearBet) {
      return;
    }

    dispatch({ type: ACTIONS.CLEAR_BET });
  };

  const handleRefill = () => {
    if (!canRefill) {
      return;
    }

    dispatch({ type: ACTIONS.REFILL_BALANCE });
  };

  const handleStand = async () => {
    if (!canStand) {
      return;
    }

    dispatch({ type: ACTIONS.DEALER_START });

    await runDealerTurn({
      getState: () => stateRef.current,
      dispatch,
      maxScore: MAX_SCORE,
      pauseMs: DEALER_ROLL_PAUSE_MS,
    });

    const finalDealer = stateRef.current.dealerTotal;
    const finalPlayer = stateRef.current.playerTotal;

    if (finalDealer > MAX_SCORE) {
      dispatch({
        type: ACTIONS.DEALER_END,
        payload: {
          result: "Dealer busts over 21. Player wins.",
          winner: "player",
        },
      });
      return;
    }

    if (finalDealer > finalPlayer) {
      dispatch({
        type: ACTIONS.DEALER_END,
        payload: {
          result: "Dealer wins with a higher score.",
          winner: "dealer",
        },
      });
      return;
    }

    if (finalDealer < finalPlayer) {
      dispatch({
        type: ACTIONS.DEALER_END,
        payload: {
          result: "Player wins with a higher score.",
          winner: "player",
        },
      });
      return;
    }

    dispatch({
      type: ACTIONS.DEALER_END,
      payload: { result: "Tie game.", winner: "tie" },
    });
  };

  const handleReset = () => {
    dispatch({ type: ACTIONS.RESET });
  };

  return (
    <div
      className="play"
      onFocus={(event) => {
        lastFocusedRef.current = event.target;
      }}
      onBlur={(event) => {
        if (!event.target.disabled) lastFocusedRef.current = null;
      }}
    >
      <h1>Dice 21</h1>
      <p className="play-status" role="status">
        {statusText}
      </p>
      <BalanceAndPayout
        balance={state.balance}
        currentBet={state.currentBet}
        canRefill={canRefill}
        onRefill={handleRefill}
        regularProfit={regularProfit}
        hit21Profit={hit21Profit}
      />
      <BetControls
        betInput={state.betInput}
        canManageBet={canManageBet}
        canPlaceBet={canPlaceBet}
        canClearBet={canClearBet}
        currentBet={state.currentBet}
        onBetInputChange={handleBetInputChange}
        onPlaceBet={handlePlaceBet}
        onClearBet={handleClearBet}
        placeBetRef={placeBetRef}
      />
      <MatchupPanel
        playerTotal={state.playerTotal}
        dealerTotal={state.dealerTotal}
        playerRolls={state.playerRolls}
        dealerRolls={state.dealerRolls}
        playerDisplayDice={state.playerDisplayDice}
        dealerDisplayDice={state.dealerDisplayDice}
        latestPlayerRoll={latestPlayerRoll}
        latestDealerRoll={latestDealerRoll}
      />

      <div className="play-actions">
        {/* aria-disabled while dice are rolling: the handlers already ignore
            presses then, and really disabling would lose keyboard focus */}
        <button
          type="button"
          className="btn-primary"
          ref={rollRef}
          onClick={handlePlayerRoll}
          disabled={!canPlayerRoll && !state.isPlayerRolling}
          aria-disabled={state.isPlayerRolling}
        >
          Roll dice
        </button>
        <button
          type="button"
          onClick={handleStand}
          disabled={!canStand && !state.isDealerRolling}
          aria-disabled={state.isDealerRolling}
        >
          Stand
        </button>
        <button type="button" ref={newGameRef} onClick={handleReset}>
          New game
        </button>
      </div>

      <div className="play-stats">
        <span>
          Player wins: <strong>{state.playerWins}</strong>
        </span>
        <span>
          Dealer wins: <strong>{state.dealerWins}</strong>
        </span>
        <span>
          Ties: <strong>{state.ties}</strong>
        </span>
      </div>

      <div className="dice-history">
        <RollHistory title="Player's rolls" rolls={state.playerRolls} />
        <RollHistory title="Dealer's rolls" rolls={state.dealerRolls} />
      </div>
    </div>
  );
}

export default DiceBlackjack;
