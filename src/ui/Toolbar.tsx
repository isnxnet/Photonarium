import {
  BookOpen,
  Box,
  Camera,
  ChartNoAxesCombined,
  ChevronDown,
  CircleHelp,
  Download,
  FileJson,
  FileSpreadsheet,
  FlaskConical,
  FolderOpen,
  Keyboard,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Settings2,
  Undo2,
  Upload,
} from 'lucide-react'
import { useRef } from 'react'
import { guides } from '../lab/experiments'
import { download, fileName, localList, parse, serialize } from '../lab/files'
import type { Mode } from '../lab/laboratory'
import { imageURL } from './assets'
import { cx, IconButton, Item, lab, Popover, useLab } from './common'

export function exportProject() {
  const p = lab.read().project
  download(fileName(p.title) + '.photonarium.json', serialize(p))
}
export function screenshot() {
  const img = lab.bench?.screenshot()
  if (img) download(fileName(lab.read().project.title) + '.png', img)
}
export function save() {
  const { project } = lab.read()
  if (localList().includes(project.title)) lab.save()
  else lab.set({ modal: 'save' })
}
export function Toolbar() {
  const state = useLab(),
    p = state.project
  const input = useRef<HTMLInputElement>(null)
  const current = guides.find((g) => g.id === p.experiment)
  function mode(m: Mode) {
    if (m === 'Experiments') lab.set({ modal: 'experiments' })
    else lab.set({ mode: m })
  }
  return (
    <header className="toolbar">
      <div className="top-left">
        <Popover
          label="Photonarium menu"
          buttonClass="brand"
          trigger={
            <>
              <img src={imageURL('photonarium.svg')} alt="" />
              <span>Photonarium</span>
            </>
          }
        >
          <Item icon={Plus} onClick={() => lab.set({ modal: 'new' })}>
            New bench
          </Item>
          <Item icon={FolderOpen} onClick={() => lab.set({ modal: 'open' })}>
            Open saved setup
          </Item>
          <Item icon={Upload} onClick={() => input.current?.click()}>
            Import JSON
          </Item>
          <hr />
          <Item icon={Settings2} onClick={() => lab.set({ modal: 'settings' })}>
            Lab settings
          </Item>
          <Item icon={BookOpen} onClick={() => lab.set({ modal: 'manual' })}>
            Laboratory manual
          </Item>
          <Item icon={Keyboard} onClick={() => lab.set({ modal: 'help' })}>
            Controls &amp; shortcuts
          </Item>
        </Popover>
        <span className="divider" />
        <Popover
          buttonClass="project-title"
          label="Project menu"
          trigger={
            <>
              <span>{p.title}</span>
              <ChevronDown size={14} />
            </>
          }
        >
          <Item icon={Plus} onClick={() => lab.set({ modal: 'new' })}>
            New bench
          </Item>
          <Item icon={FolderOpen} onClick={() => lab.set({ modal: 'open' })}>
            Open saved setup
          </Item>
          <Item icon={Save} onClick={() => lab.set({ modal: 'save' })}>
            Save as…
          </Item>
          <Item icon={Upload} onClick={() => input.current?.click()}>
            Import JSON
          </Item>
          <hr />
          {current && (
            <>
              <Item icon={BookOpen} onClick={() => lab.set({ mode: 'Experiments', right: true })}>
                Experiment guide
              </Item>
              <Item icon={RotateCcw} onClick={() => lab.load(current.id)}>
                Reset experiment
              </Item>
            </>
          )}
          <Item icon={FlaskConical} onClick={() => lab.set({ modal: 'experiments' })}>
            Browse experiments
          </Item>
        </Popover>
        <input
          type="file"
          ref={input}
          hidden
          accept=".json,application/json"
          aria-label="Import setup JSON"
          onChange={async (e) => {
            const file = e.currentTarget.files?.[0]
            e.currentTarget.value = ''
            if (file)
              try {
                if (file.size > 4000000) throw Error('File exceeds 4 MB')
                lab.replace(parse(await file.text()))
                lab.notify('Imported ' + file.name)
              } catch (e) {
                lab.notify(e instanceof Error ? e.message : 'Unable to import this setup')
              }
          }}
        />
      </div>
      <nav className="mode-picker" aria-label="Workspace">
        {(
          [
            ['Sandbox', Box],
            ['Experiments', FlaskConical],
            ['Analysis', ChartNoAxesCombined],
          ] as const
        ).map(([name, Icon]) => (
          <button
            key={name}
            title={name}
            onClick={() => mode(name)}
            aria-label={name}
            className={cx(name === state.mode && 'current')}
            aria-pressed={name === state.mode}
          >
            <Icon size={15.5} />
            <span>{name}</span>
          </button>
        ))}
      </nav>
      <div className="top-actions">
        <IconButton
          label="Undo (Ctrl Z)"
          icon={Undo2}
          disabled={!state.undoable}
          onClick={() => lab.undo()}
        />
        <IconButton
          label="Redo (Ctrl Shift Z)"
          icon={Redo2}
          disabled={!state.redoable}
          onClick={() => lab.undo(true)}
        />
        <span className="divider" />
        <button className="bar-save" onClick={save} title="Save setup (Ctrl S)" aria-label="Save setup">
          <Save size={16} />
          <span>Save</span>
        </button>
        <Popover
          label="Export"
          buttonClass="primary export-btn"
          align="right"
          trigger={
            <>
              <Download size={15} />
              <span>Export</span>
              <ChevronDown size={13} />
            </>
          }
        >
          <Item icon={FileJson} onClick={exportProject}>
            Setup JSON
          </Item>
          <Item icon={Camera} onClick={screenshot}>
            Viewport PNG
          </Item>
          <Item icon={FileSpreadsheet} onClick={() => lab.set({ modal: 'export' })}>
            Measurements…
          </Item>
        </Popover>
        <span className="divider" />
        <IconButton
          label="Lab settings"
          icon={Settings2}
          size={17}
          onClick={() => lab.set({ modal: 'settings' })}
        />
        <IconButton
          className="help-btn"
          label="Controls and help (?)"
          icon={CircleHelp}
          size={17}
          onClick={() => lab.set({ modal: 'help' })}
        />
      </div>
    </header>
  )
}
