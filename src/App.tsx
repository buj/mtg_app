import { useState, type CSSProperties } from 'react';
import { CommanderDamageDialog } from './components/CommanderDamageDialog';
import { DragLine } from './components/DragLine';
import { EffectDialog } from './components/EffectDialog';
import { GameMenu } from './components/GameMenu';
import { HistoryDialog } from './components/HistoryDialog';
import { MemesDialog } from './components/MemesDialog';
import { NewGameDialog } from './components/NewGameDialog';
import { PlayerPanel } from './components/PlayerPanel';
import { SetLifeDialog } from './components/SetLifeDialog';
import { Seat } from './components/Seat';
import { gridTemplate, LAYOUTS } from './game/layouts';
import { describeEntry } from './game/log';
import { PLAYER_LOOK } from './game/players';
import type { PlayerId } from './game/types';
import { usePlayerGestures } from './hooks/usePlayerGestures';
import { useRandomPicker } from './hooks/useRandomPicker';
import { useWakeLock } from './hooks/useWakeLock';
import { useGameDispatch, useGameState } from './state/context';
import styles from './App.module.css';

type Dialog = 'menu' | 'newGame' | 'history' | 'memes' | null;

export default function App() {
  useWakeLock();
  const state = useGameState();
  const dispatch = useGameDispatch();
  const { players, settings, startedAt, history } = state;
  const lastStep = history.at(-1);
  const layout = LAYOUTS[settings.layout];

  const [expanded, setExpanded] = useState<PlayerId | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [commander, setCommander] = useState<{ from: PlayerId; to: PlayerId } | null>(null);
  const [effectTargets, setEffectTargets] = useState<PlayerId[] | null>(null);
  const [lifeEditor, setLifeEditor] = useState<PlayerId | null>(null);
  const toggleExpanded = (id: PlayerId) => setExpanded((e) => (e === id ? null : id));
  const { drag, group, bind, bindButton } = usePlayerGestures({
    onTap: toggleExpanded,
    onHold: setLifeEditor,
    onCommanderDrag: (from, to) => setCommander({ from, to }),
    onGroup: setEffectTargets,
  });
  const picker = useRandomPicker();

  const expandedIndex = players.findIndex((p) => p.id === expanded);
  const template = gridTemplate(layout, expandedIndex >= 0 ? expandedIndex : null);
  const byId = (id: PlayerId) => players.find((p) => p.id === id);
  const commanderSource = commander && byId(commander.from);
  const commanderTarget = commander && byId(commander.to);

  // Face the one player who wasn't touched (most likely whoever is acting on
  // everyone else), otherwise the player touched first.
  const effectDialogRotation = (touched: PlayerId[]) => {
    const untouched = players.filter((p) => !touched.includes(p.id));
    const facing = untouched.length === 1 ? untouched[0].id : touched[0];
    return layout.seats[players.findIndex((p) => p.id === facing)].rotation;
  };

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
              players={players}
              mode={expanded === null ? 'normal' : expanded === player.id ? 'expanded' : 'compact'}
              dragHandlers={bind(player.id)}
              buttonDrag={bindButton(player.id)}
              onToggleExpand={() => toggleExpanded(player.id)}
              onEffect={setEffectTargets}
              isGrouped={group.includes(player.id)}
              isDragSource={drag?.fromId === player.id}
              isDropTarget={drag?.targetId === player.id}
              isPicked={picker.picked === player.id}
            />
          </Seat>
        ))}
      </main>

      {expanded === null && (
        <div className={`${styles.centerControls} ${layout.controls === 'vertical' ? styles.vertical : ''}`}>
          <button className={styles.roundButton} aria-label="Menu" onClick={() => setDialog('menu')}>
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
          <button className={styles.roundButton} aria-label="Memes" onClick={() => setDialog('memes')}>
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="M9 18V5l11-2v13" />
              <circle cx="6" cy="18" r="3" />
              <circle cx="17" cy="16" r="3" />
            </svg>
          </button>
          <button
            className={styles.roundButton}
            aria-label="Undo"
            title={lastStep ? `Undo: ${describeEntry(lastStep.entry)}` : 'Nothing to undo'}
            disabled={!lastStep}
            onClick={() => dispatch({ type: 'undo' })}
          >
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="M9 14 4 9l5-5" />
              <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
            </svg>
          </button>
        </div>
      )}

      {drag && <DragLine drag={drag} color={PLAYER_LOOK[drag.fromId].color} />}

      {commanderSource && commanderTarget && (
        <CommanderDamageDialog
          source={commanderSource}
          target={commanderTarget}
          rotation={layout.seats[players.indexOf(commanderTarget)].rotation}
          onClose={() => setCommander(null)}
        />
      )}

      {lifeEditor && byId(lifeEditor) && (
        <SetLifeDialog
          player={byId(lifeEditor)!}
          rotation={layout.seats[players.findIndex((p) => p.id === lifeEditor)].rotation}
          onClose={() => setLifeEditor(null)}
        />
      )}

      {effectTargets && (
        <EffectDialog
          initial={effectTargets}
          rotation={effectDialogRotation(effectTargets)}
          onClose={() => setEffectTargets(null)}
        />
      )}

      {dialog === 'menu' && (
        <GameMenu
          onNewGame={() => setDialog('newGame')}
          onPickRandom={() => {
            setDialog(null);
            picker.pick(players.map((p) => p.id));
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
            dispatch({ type: 'newGame', settings: s, timestamp: Date.now() });
            setExpanded(null);
            setDialog(null);
          }}
        />
      )}
      {dialog === 'history' && <HistoryDialog onClose={() => setDialog(null)} />}
      {dialog === 'memes' && <MemesDialog onClose={() => setDialog(null)} />}
    </>
  );
}
