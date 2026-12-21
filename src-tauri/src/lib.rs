#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_dialog::init())
    .plugin(tauri_plugin_fs::init())
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }

      #[cfg(any(windows, target_os = "macos", target_os = "linux"))]
      if !cfg!(debug_assertions) {
        use tauri_plugin_dialog::{DialogExt, MessageDialogKind};

        app.handle()
          .plugin(tauri_plugin_updater::Builder::new().build())?;

        // No editor or autosave session exists while a restart is still possible.
        let handle = app.handle().clone();
        tauri::async_runtime::spawn(async move {
          if let Err(e) = check_for_updates(&handle).await {
            log::warn!("updater: {e}");
          }
          if let Err(e) = open_editor(&handle) {
            log::error!("editor: {e}");
            handle.dialog()
              .message("Не удалось открыть окно редактора.")
              .kind(MessageDialogKind::Error)
              .show(move |_| handle.exit(1));
          }
        });
        return Ok(());
      }

      open_editor(app.handle())?;
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}

fn open_editor(app: &tauri::AppHandle) -> tauri::Result<()> {
  tauri::WebviewWindowBuilder::from_config(app, &app.config().app.windows[0])?.build()?;
  Ok(())
}

#[cfg(any(windows, target_os = "macos", target_os = "linux"))]
async fn check_for_updates(app: &tauri::AppHandle) -> tauri_plugin_updater::Result<()> {
  use std::time::Duration;
  use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
  use tauri_plugin_updater::UpdaterExt;

  let updater = app.updater_builder()
    .timeout(Duration::from_secs(3))
    .configure_client(|client| client
      .connect_timeout(Duration::from_secs(5))
      .read_timeout(Duration::from_secs(10)))
    .build()?;
  let Some(mut update) = updater.check().await? else {
    return Ok(());
  };

  let prompt = app.dialog()
    .message(format!(
      "Доступна версия {}. Загрузить и установить её сейчас?\n\n\
       После установки редактор перезапустится. Если отложить обновление, \
       мы предложим его при следующем запуске.",
      update.version
    ))
    .title("Обновление Domestic_v1")
    .buttons(MessageDialogButtons::OkCancelCustom(
      "Обновить и перезапустить".into(),
      "Позже".into(),
    ));
  if !tauri::async_runtime::spawn_blocking(move || prompt.blocking_show()).await? {
    return Ok(());
  }

  // The download has its own timeout. On Windows installation exits the process.
  update.timeout = Some(Duration::from_secs(120));
  if let Err(error) = update.download_and_install(|_, _| {}, || {}).await {
    let notice = app.dialog()
      .message("Не удалось установить обновление. Откроется текущая версия редактора.")
      .kind(MessageDialogKind::Warning);
    tauri::async_runtime::spawn_blocking(move || notice.blocking_show()).await?;
    return Err(error);
  }
  app.restart();
}
