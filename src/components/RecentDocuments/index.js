import React, { useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { Button, Modal, ModalHeader, ModalBody, ModalFooter } from 'reactstrap'
import { flushAutosave, readStoredScore } from '../../utils/documentSession'
import { listRecentDocuments, readRecentDocument } from '../../utils/documentStorage'
import './style.css'

export default function RecentDocuments({ onOpen, closeMenu }) {
  const [dialog, setDialog] = useState(null)
  const request = useRef(0)

  function close() {
    request.current += 1
    setDialog(null)
  }

  async function show() {
    closeMenu()
    const token = request.current
    setDialog({ loading: true })
    let error
    try {
      await flushAutosave()
    } catch {
      error = 'Текущие правки не сохранены. Перед открытием другого документа экспортируйте их в файл.'
    }
    if (token !== request.current) return
    try {
      const items = await listRecentDocuments()
      if (token === request.current) setDialog({ items, error })
    } catch {
      if (token === request.current) setDialog({ error: 'Не удалось получить список последних документов.' })
    }
  }

  async function open(id) {
    const token = request.current
    setDialog({ ...dialog, opening: id })
    try {
      const value = await readRecentDocument(id)
      if (token !== request.current) return
      onOpen(readStoredScore(value))
      close()
    } catch {
      if (token === request.current) {
        setDialog({ items: dialog.items, error: 'Не удалось открыть документ. Выберите другой или восстановите резервную копию.' })
      }
    }
  }

  return (
    <React.Fragment>
      <button type="button" className="btn btn-light app-menu-item" onClick={show}>
        Последние документы
      </button>
      <Modal isOpen={dialog !== null} toggle={close} labelledBy="recent-documents-title">
        <ModalHeader id="recent-documents-title" toggle={close}>Последние документы</ModalHeader>
        <ModalBody>
          {dialog?.error && <p role="alert" className="alert alert-warning">{dialog.error}</p>}
          {dialog?.loading && <span role="status">Загрузка…</span>}
          {dialog?.items?.length === 0 && 'Пока нет других документов.'}
          {!!dialog?.items?.length && (
            <React.Fragment>
              <p>Выберите документ. Он заменит текущий лист.</p>
              {dialog.items.map(({ id, name, savedAt }) => (
                <Button
                  key={id}
                  className="recent-document"
                  color="light"
                  disabled={dialog.opening != null}
                  onClick={() => open(id)}
                >
                  <span>{name}</span>
                  <time dateTime={new Date(savedAt).toISOString()}>
                    {dialog.opening === id ? 'Открытие…' : new Date(savedAt).toLocaleString('ru-RU')}
                  </time>
                </Button>
              ))}
            </React.Fragment>
          )}
        </ModalBody>
        <ModalFooter><Button color="secondary" onClick={close}>Закрыть</Button></ModalFooter>
      </Modal>
    </React.Fragment>
  )
}

RecentDocuments.propTypes = {
  onOpen: PropTypes.func.isRequired,
  closeMenu: PropTypes.func.isRequired,
}
