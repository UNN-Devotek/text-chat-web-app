const HISTORY_LIMIT = 100

/** Holds one immutable value. change() is a live step of an edit, commit() makes the edit one undo step. */
export function createStore(initial, onChange) {
  let value = initial
  let committed = initial
  let past = []
  let future = []
  const show = next => {
    value = next
    onChange(value)
  }
  const travel = (from, to) => {
    if (!from.length) return
    to.push(committed)
    committed = from.pop()
    show(committed)
  }
  const store = {
    get value() { return value },
    get canUndo() { return past.length > 0 },
    get canRedo() { return future.length > 0 },
    change: show,
    commit() {
      if (JSON.stringify(value) === JSON.stringify(committed)) return
      past = [...past, committed].slice(-HISTORY_LIMIT)
      future = []
      committed = value
      onChange(value)
    },
    cancel() { show(committed) },
    replace(next) {
      store.commit()
      value = next
      store.commit()
    },
    undo() {
      store.commit()
      travel(past, future)
    },
    redo() {
      store.commit()
      travel(future, past)
    },
  }
  return store
}
