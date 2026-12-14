"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useSofia } from "./SofiaProvider";
import { RoundBtn } from "./ui";
import CreateWizard from "./CreateWizard";
import Making from "./Making";
import Reader from "./Reader";
import ProfilePicker from "./ProfilePicker";
import { FailedStory, Gate } from "./Gate";

function ToastBox() {
  const { currentToast, dismissToast } = useSofia();
  if (!currentToast) return null;
  const { text, action } = currentToast;
  return (
    <div className="toast" role="status" key={currentToast.id}>
      <div>{text}</div>
      {action ? (
        <button className="b" onClick={() => { dismissToast(); action.run(); }}>
          {action.label}
        </button>
      ) : (
        <button className="b" onClick={dismissToast} aria-label="Cerrar aviso">
          ✓
        </button>
      )}
    </div>
  );
}

/** Única ventana de la app: su contenido cambia sin cerrarse, como en la propuesta. */
export default function SofiaDialog() {
  const { view, setView, close, dialogRef, prefs, currentToast } = useSofia();
  const reading = view?.type === "reader";
  const open = !!view;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open, dialogRef]);

  useEffect(() => {
    if (dialogRef.current) dialogRef.current.scrollTop = 0;
  }, [view, dialogRef]);

  return (
    <>
      <dialog
        ref={dialogRef}
        className={reading ? `${prefs.big ? "big" : ""} ${prefs.night ? "night" : ""}`.trim() : undefined}
        onClose={(e) => {
          // Escape o gesto «atrás»: la ventana ya se cerró y falta avisarle a la app
          if (view && e.target === e.currentTarget && !e.currentTarget.open) close();
        }}
        onClick={(e) => {
          // Un enlace lleva a otra página: la ventana no debe quedar encima
          const link = (e.target as HTMLElement).closest("a");
          if (link && link.target !== "_blank") setView(null);
        }}
      >
        {view?.type === "wizard" && <CreateWizard key={view.world ?? "libre"} world={view.world} saved={view.draft} />}
        {view?.type === "making" && <Making />}
        {view?.type === "opening" && <Opening />}
        {view?.type === "reader" && <Reader key={view.book.id} initial={view.book} />}
        {view?.type === "profile" && <ProfilePicker />}
        {view?.type === "gate" && <Gate gate={view.gate} />}
        {view?.type === "failed" && <FailedStory story={view.story} />}
        {open && <ToastBox />}
      </dialog>
      {!open && currentToast && createPortal(<ToastBox />, document.body)}
    </>
  );
}

function Opening() {
  const { close } = useSofia();
  return (
    <>
      <div className="row">
        <RoundBtn icon="x" label="Cerrar" onClick={close} />
      </div>
      <h2 role="status">Abriendo el libro…</h2>
      <div className="spread">
        <div className="ghost" style={{ aspectRatio: 1.5 }} />
        <div />
      </div>
    </>
  );
}
