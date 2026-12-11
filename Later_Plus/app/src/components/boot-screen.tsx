export function BootScreen() {
  return (
    <main className="grid min-h-dvh place-items-center bg-bg px-6 text-center">
      <div className="max-w-md space-y-3">
        <p className="text-xs font-medium tracking-[0.22em] text-muted uppercase">Later</p>
        <h1 className="font-display text-4xl leading-tight md:text-5xl">
          Напиши сейчас.
          <br />
          Отправь позже.
        </h1>
        <p className="text-sm text-muted">Загружаем сессию…</p>
      </div>
    </main>
  );
}
