import React from "react";
import ReactDOM from "react-dom";
import "./boardgame.css";
import ProjectLinks from "./ProjectLinks";

function Square(props) {
  return (
    <button
      type="button"
      className="square"
      onClick={props.onClick}
      aria-label={props.label}
    >
      {props.value}
    </button>
  );
}

class Board extends React.Component {
  renderSquare(i) {
    return (
      <Square
        key={i}
        value={this.props.squares[i]}
        label={`Row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}, ${
          this.props.squares[i] || "empty"
        }`}
        onClick={() => this.props.onClick(i)}
      />
    );
  }

  render() {
    return (
      <div className="tictacboard">
        {Array(9)
          .fill(null)
          .map((_, i) => this.renderSquare(i))}
      </div>
    );
  }
}

export default class Game extends React.Component {
  constructor() {
    super();
    this.state = {
      history: [
        {
          squares: Array(9).fill(null),
        },
      ],
      stepNumber: 0,
      xIsNext: true,
      xWins: 0,
      oWins: 0,
    };
  }

  handleClick(i) {
    const history = this.state.history.slice(0, this.state.stepNumber + 1);
    const current = history[history.length - 1];
    const squares = current.squares.slice();
    if (calculateWinner(squares) || squares[i]) {
      return;
    }
    squares[i] = this.state.xIsNext ? "X" : "O";
    const winner = calculateWinner(squares);

    this.setState((state) => ({
      history: history.concat([
        {
          squares: squares,
        },
      ]),
      stepNumber: history.length,
      xIsNext: !state.xIsNext,
      xWins: state.xWins + (winner === "X" ? 1 : 0),
      oWins: state.oWins + (winner === "O" ? 1 : 0),
    }));
  }

  jumpTo(step) {
    this.setState({
      stepNumber: step,
      xIsNext: step % 2 === 0,
    });
  }

  resetGame() {
    this.setState({
      history: [
        {
          squares: Array(9).fill(null),
        },
      ],
      stepNumber: 0,
      xIsNext: true,
    });
  }
  render() {
    const history = this.state.history;
    const current = history[this.state.stepNumber];
    const winner = calculateWinner(current.squares);

    const moves = history.map((step, move) => {
      const desc = move ? "Move #" + move : "Game start";
      return (
        <li key={move}>
          <button type="button" onClick={() => this.jumpTo(move)}>
            {desc}
          </button>
        </li>
      );
    });

    let status;
    if (winner) {
      status = "Winner: " + winner;
    } else if (current.squares.every(Boolean)) {
      status = "It's a draw";
    } else {
      status = "Next player: " + (this.state.xIsNext ? "X" : "O");
    }

    return (
      <>
        <div className="game">
          <h1 className="h3 mb-0">TicTacToe</h1>
          <div className="game-score">
            <span>X Wins: {this.state.xWins}</span>
            <span>O Wins: {this.state.oWins}</span>
          </div>
          <div className="game-status" role="status">
            {status}
          </div>
          <div className="game-board">
            <Board
              squares={current.squares}
              onClick={(i) => this.handleClick(i)}
            />
          </div>
          <button type="button" onClick={() => this.resetGame()}>
            Reset Game
          </button>
          <div className="game-info">
            <ol>{moves}</ol>
          </div>
        </div>
      </>
    );
  }
}

// ========================================

//ReactDOM.createRoot(document.getElementById('tictac')).render(<Game />)

function calculateWinner(squares) {
  const lines = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];
  for (let i = 0; i < lines.length; i++) {
    const [a, b, c] = lines[i];
    if (squares[a] && squares[a] === squares[b] && squares[a] === squares[c]) {
      return squares[a];
    }
  }
  return null;
}
