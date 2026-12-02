import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { ExampleEntry } from './api/api-schemas';
import styles from './App.module.css';
import { BindingCard } from './components/BindingCard';
import { Brazier } from './components/Brazier';
import { CircleRing } from './components/CircleRing';
import { Curtain } from './components/Curtain';
import { ExampleCards } from './components/ExampleCards';
import { ExportButtons } from './components/ExportButtons';
import { GrantedStamp } from './components/GrantedStamp';
import { IntegrityMedal } from './components/IntegrityMedal';
import { LiveRegion } from './components/LiveRegion';
import { PawStateText } from './components/PawStateText';
import { EXAMPLE_NOTE_MESSAGE } from './api/api-messages';
import { PlateFrame } from './components/PlateFrame';
import { RayDisc } from './components/RayDisc';
import { RewriteButton } from './components/RewriteButton';
import { SoundToggle } from './components/SoundToggle';
import { StopButton } from './components/StopButton';
import { WishLine } from './components/WishLine';
import { PHONE_QUERY, useMediaQuery } from './hooks/use-media-query';
import { usePhoneFocus } from './hooks/use-phone-focus';
import { useReducedMotion } from './hooks/use-reduced-motion';
import { useResultFirst } from './hooks/use-result-first';
import { PawStage } from './scene/PawStage';
import { projectGrant } from './state/paw-selectors';
import { isReadyRound, readyClauseOf } from './state/ready-rounds';
import { useSession } from './state/SessionProvider';
import type { SubmitOutcome } from './state/use-paw-session';
import { removeStaticShell } from './static-shell';

const NO_ENTRIES: readonly ExampleEntry[] = [];

/**
 * The page. It must be rendered inside a `SessionProvider`.
 *
 * DOM order is the tab order (design.md section 7, Req 8.1). There are two orders, and the JSX holds only the first:
 *   - usual (desktop always; a phone before a Grant, while granting, after Rewrite): wish input, "for…", "Make the
 *     wish", example cards, circles, binding card, Stop, export slot, sound slot;
 *   - result first (a phone with a Grant, A12): circles, binding card, Stop or export slot, then the wish line and the
 *     example cards, then the sound slot.
 * `useResultFirst` moves the wish slot and the examples slot by ref between the two, before paint; `usePhoneFocus` then
 * scrolls and focuses (phone only). CSS grid places the pieces (App.module.css); there is no `order` and no positive
 * tabindex. The decoration, the paw, the stamp and the medal are not focusable, so they can sit anywhere.
 */
export function App() {
  const {
    ctx,
    view,
    examples,
    notice,
    examplesOnly,
    liveText,
    liveSeq,
    grantedSeq,
    live,
    tier,
    adultConfirmed,
    replayed,
    setAdultConfirmed,
    dispatch,
    submitWish,
    bridge,
    sound,
    api,
  } = useSession();
  const reducedMotion = useReducedMotion();

  const [text, setText] = useState('');
  const [context, setContext] = useState('');
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  // Typing a wish of one's own dims the example row until the next submit (Req 3.2).
  const [dimmed, setDimmed] = useState(false);

  // The static shell from index.html has done its job once React has committed. It is position: fixed, so removing
  // it moves nothing.
  useEffect(() => {
    removeStaticShell();
  }, []);

  const entries = examples.kind === 'ready' ? examples.entries : NO_ENTRIES;
  const selected = selectedIndex === null ? null : (entries[selectedIndex] ?? null);

  // The example list swaps when live wishes turn out to be outside (the ready rounds replace it). The old index would
  // point at another card, so the selection goes with the old list.
  const [seenEntries, setSeenEntries] = useState(entries);
  if (entries !== seenEntries) {
    setSeenEntries(entries);
    setSelectedIndex(null);
  }

  // From the Grant until Rewrite the machine takes no new wish (A14, Req 13.11). Granting keeps its native disabling.
  const sealed = ctx.phase !== 'idle' && ctx.phase !== 'granting';
  const readyReplay = replayed !== null && isReadyRound(replayed);
  const exampleNote = readyReplay ? EXAMPLE_NOTE_MESSAGE : undefined;

  function typed(): void {
    setSelectedIndex(null);
    setDimmed(true);
  }

  function selectExample(entry: ExampleEntry, index: number): void {
    setText(entry.wish.text);
    setContext(entry.wish.context ?? '');
    setSelectedIndex(index);
    setDimmed(false);
  }

  function makeWish(): SubmitOutcome {
    // The example only counts while the wish line still holds it as shown (the session checks this too).
    const unmodified =
      selected !== null && text === selected.wish.text && context === (selected.wish.context ?? '');
    const outcome = submitWish({ text, context, example: unmodified ? selected : null });
    setDimmed(false);
    return outcome;
  }

  // Result first (A12): a phone with a Grant. The order of these two hooks matters: the move, then scroll and focus. Both
  // are layout effects, so both run before the passive effect below that focuses the wish input after a rewrite.
  const phone = useMediaQuery(PHONE_QUERY);
  const resultFirst = phone && ctx.grant !== null;
  const layoutRef = useRef<HTMLDivElement>(null);
  const examplesSlotRef = useRef<HTMLDivElement>(null);
  const ringSlotRef = useRef<HTMLDivElement>(null);
  const soundSlotRef = useRef<HTMLDivElement>(null);
  const wishSlotRef = useRef<HTMLDivElement>(null);
  useResultFirst(resultFirst, { wish: wishSlotRef, examples: examplesSlotRef, ring: ringSlotRef, sound: soundSlotRef });
  usePhoneFocus({
    phone,
    phase: ctx.phase,
    grantedSeq,
    showExport: view.showExport,
    root: layoutRef,
    wish: wishSlotRef,
    examples: examplesSlotRef,
  });

  // After a rewrite the wish input takes focus. It waits for the commit: from the binding card the dialog is still
  // modal until it closes, and the button that was clicked on the end screen is gone by then. Result first ends with a
  // rewrite (no Grant), so the layout effect above has moved the wish slot back before this runs.
  const focusWishNext = useRef(false);
  useEffect(() => {
    if (!focusWishNext.current) return;
    focusWishNext.current = false;
    wishSlotRef.current?.querySelector('input')?.focus();
  });

  function rewrite(): void {
    focusWishNext.current = true;
    dispatch({ type: 'rewrite' });
    setText('');
    setContext('');
    setSelectedIndex(null);
    setDimmed(false);
  }

  // Escape in the example row deselects the card (Req 8.1). Escape in the binding card is the dialog's own cancel.
  function handleExamplesKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === 'Escape' && !sealed) setSelectedIndex(null);
  }

  return (
    <main className={styles.page}>
      {exampleNote ? <p className={styles.exampleNote} data-example-note>{exampleNote}</p> : null}
      <PlateFrame>
        <div className={styles.layout} ref={layoutRef} data-result-first={resultFirst ? 'true' : undefined}>
          <div className={styles.decorLayer} aria-hidden="true">
            <Curtain side="left" />
            <Curtain side="right" />
            <Brazier side="left" />
            <Brazier side="right" />
          </div>

          <div className={styles.pawBox}>
            <RayDisc pulseKey={grantedSeq} />
            <PawStage
              bridge={bridge}
              initialCurled={ctx.curled}
              initialPose={ctx.phase === 'ended' && ctx.endReason === 'all-closed' ? 'rested' : 'upright'}
              granting={ctx.phase === 'granting'}
              reducedMotion={reducedMotion}
            />
            <div className={styles.stateText}>
              <PawStateText ctx={ctx} />
            </div>
          </div>

          <div className={styles.stampSlot}>
            <GrantedStamp grant={ctx.grant} grantedSeq={grantedSeq} reducedMotion={reducedMotion} />
          </div>

          <div className={styles.medalSlot}>
            <IntegrityMedal medal={view.medal} />
          </div>

          <LiveRegion text={liveText} seq={liveSeq} />

          {/* From here on, DOM order is the tab order. The wish slot and the examples slot are moved by ref when result
              first (use-result-first.ts), so nothing conditional may be rendered right before them. */}
          <div className={styles.wishSlot} ref={wishSlotRef}>
            <WishLine
              text={text}
              context={context}
              onTextChange={(value) => {
                setText(value);
                typed();
              }}
              onContextChange={(value) => {
                setContext(value);
                typed();
              }}
              onSubmit={makeWish}
              granting={ctx.phase === 'granting'}
              notice={notice}
              outside={live === 'outside'}
              tier={tier}
              adultConfirmed={adultConfirmed}
              onAdultChange={setAdultConfirmed}
              sealed={sealed}
            />
          </div>

          <div className={styles.examplesSlot} ref={examplesSlotRef} onKeyDown={handleExamplesKeyDown}>
            <ExampleCards
              state={examples}
              selectedIndex={selectedIndex}
              dimmed={dimmed}
              onSelect={selectExample}
              locked={sealed}
            />
          </div>

          {/* Same centre as the paw box, so the desktop ring (a zero-size anchor) surrounds the paw. */}
          <div className={styles.ringSlot} ref={ringSlotRef}>
            <CircleRing
              circles={view.circles}
              curses={ctx.grant?.curses ?? []}
              onActivate={(index) => dispatch({ type: 'circle_activated', index })}
            />
          </div>

          <BindingCard
            card={view.card}
            judgeResting={examplesOnly && !readyReplay}
            liveOnly={replayed !== null && !readyReplay}
            readyClause={view.card === null ? undefined : readyClauseOf(replayed, view.card.curse.id)}
            notice={notice}
            exampleNote={exampleNote}
            onAccept={(clause) => dispatch({ type: 'bind_submitted', kind: 'ears-clause', clause })}
            onRewrite={rewrite}
            onCancel={() => dispatch({ type: 'card_closed' })}
          />

          <div className={styles.actions} data-actions>
            <StopButton show={view.showStop} onStop={() => dispatch({ type: 'stop' })} />
            <div className={styles.exportSlot} data-slot="export">
              <ExportButtons show={view.showExport} wish={ctx.wish} grant={projectGrant(ctx)} api={api} note={exampleNote} />
            </div>
            {/* Tab order on the end screen: Take the scroll, Open in Kiro, Rewrite, then the sound toggle. */}
            <RewriteButton show={view.showExport} onRewrite={rewrite} />
          </div>

          {/* Last in the DOM, shown in a corner. */}
          <div className={styles.soundSlot} data-slot="sound" ref={soundSlotRef}>
            <SoundToggle sound={sound} />
          </div>
        </div>
      </PlateFrame>
    </main>
  );
}
