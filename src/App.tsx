import { useState, type CSSProperties } from 'react';
import { CommanderDamageDialog } from './components/CommanderDamageDialog';
import { DragLine } from './components/DragLine';
import { GameMenu } from './components/GameMenu';
import { HistoryDialog } from './components/HistoryDialog';
import { NewGameDialog } from './components/NewGameDialog';
import { PlayerPanel } from './components/PlayerPanel';
import { Seat } from './components/Seat';
import { getLayout, gridTemplate } from './game/layouts';
import { isEliminated } from './game/reducer';
import type { PlayerId } from './game/types';
import { useCommanderDrag } from './hooks/useCommanderDrag';
import { useRandomPicker } from './hooks/useRandomPicker';
import { useWakeLock } from './hooks/useWakeLock';
import { useGameDispatch, useGameState } from './state/context';
import styles from './App.module.css';

type Dialog = 'menu' | 'newGame' | 'history' | null;

export default function App() {
  useWakeLock();
  const state = useGameState();
  const dispatch = useGameDispatch();
  const { players, settings, startedAt } = state;
  const layout = getLayout(settings.layoutId, settings.playerCount);

  const [expanded, setExpanded] = useState<PlayerId | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [commander, setCommander] = useState<{ from: PlayerId; to: PlayerId } | null>(null);
  const { drag, bind } = useCommanderDrag((from, to) => setCommander({ from, to }));
  const picker = useRandomPicker();

  const expandedIndex = players.findIndex((p) => p.id === expanded);
  const template = gridTemplate(layout, expandedIndex >= 0 ? expandedIndex : null);
  const byId = (id: PlayerId) => players.find((p) => p.id === id);
  const commanderSource = commander && byId(commander.from);
  const commanderTarget = commander && byId(commander.to);

  return (
    <>
      <main
        className={styles.board}
        style={{ gridTemplateRows: template.rows, gridTemplateColumns: template.cols } as CSSProperties}
      >
        {players.map((player, i) => (
          <Seat key={`${startedAt}-${player.id}`} seat={layout.seats[i]} playerId={player.id}>
            <PlayerPanel
              player={player}
              opponents={players.filter((p) => p.id !== player.id)}
              mode={expanded === null ? 'normal' : expanded === player.id ? 'expanded' : 'compact'}
              dragHandlers={bind(player.id, () => setExpanded((e) => (e === player.id ? null : player.id)))}
              onToggleExpand={() => setExpanded((e) => (e === player.id ? null : player.id))}
              isDragSource={drag?.fromId === player.id}
              isDropTarget={drag?.targetId === player.id}
              isHighlighted={picker.highlight === player.id}
              isChosen={picker.chosen === player.id}
            />
          </Seat>
        ))}
      </main>

      {expanded === null && (
        <button className={styles.menuButton} aria-label="Menu" onClick={() => setDialog('menu')}>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
      )}

      {drag && <DragLine drag={drag} color={byId(drag.fromId)?.color ?? 'white'} />}

      {commanderSource && commanderTarget && (
        <CommanderDamageDialog
          source={commanderSource}
          target={commanderTarget}
          rotation={layout.seats[players.indexOf(commanderTarget)].rotation}
          onClose={() => setCommander(null)}
        />
      )}

      {dialog === 'menu' && (
        <GameMenu
          onNewGame={() => setDialog('newGame')}
          onPickRandom={() => {
            setDialog(null);
            picker.pick(players.filter((p) => !isEliminated(p)).map((p) => p.id));
          }}
          onHistory={() => setDialog('history')}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'newGame' && (
        <NewGameDialog
          current={settings}
          onClose={() => setDialog(null)}
          onStart={(s) => {
            dispatch({ type: 'newGame', settings: s, at: Date.now() });
            setExpanded(null);
            setDialog(null);
          }}
        />
      )}
      {dialog === 'history' && <HistoryDialog onClose={() => setDialog(null)} />}
    </>
  );
}
