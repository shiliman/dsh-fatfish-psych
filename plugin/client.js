window.__ModuleLoader__.load({
  id: 'dsh-fatfish-psych',
  factory(require) {
    'use strict'

    var React = require('react')
    var module = { exports: {} }
    var exports = module.exports

    exports.inject = ['slots', 'sidebarRight', 'sidebarRightTabs']

    var API = '/fatfish-psych'
    var TAB_ID = '@local/dsh-fatfish-psych/panel'
    var TAB_KIND = 'fatfishPsych'

    var CSS = [
      '.ffp-root{display:flex;flex-direction:column;gap:10px;height:100%;min-height:0;padding:12px;box-sizing:border-box;color:var(--dsw-alias-label-primary,#e6edf6);font-size:12px;line-height:1.5;overflow:auto}',
      '.ffp-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex:0 0 auto}',
      '.ffp-title{font-size:13px;font-weight:600;margin:0}',
      '.ffp-sub{font-size:11px;color:var(--dsw-alias-label-secondary,#9aa8ba);font-variant-numeric:tabular-nums}',
      '.ffp-box{flex:0 0 auto;border:1px solid var(--dsw-alias-border-l1,#2b394c);border-radius:7px;background:var(--dsw-alias-bg-layer-1,#18233a);padding:8px 10px;display:flex;flex-direction:column;gap:5px}',
      '.ffp-box.is-on{border-color:var(--dsw-alias-brand-primary,#8b6bff)}',
      '.ffp-h2{font-size:11px;color:var(--dsw-alias-label-secondary,#9aa8ba);letter-spacing:.04em}',
      '.ffp-row{display:flex;justify-content:space-between;gap:8px;font-variant-numeric:tabular-nums}',
      '.ffp-row span:last-child{color:var(--dsw-alias-label-secondary,#9aa8ba)}',
      '.ffp-bar{height:5px;border-radius:3px;background:var(--dsw-alias-bg-layer-2,#1b2739);overflow:hidden}',
      '.ffp-bar i{display:block;height:100%;background:var(--dsw-alias-brand-primary,#8b6bff)}',
      '.ffp-state{font-size:12px;color:var(--dsw-alias-brand-primary,#b48cff);font-weight:600}',
      '.ffp-hint{font-size:11px;color:var(--dsw-alias-label-secondary,#9aa8ba)}',
      '.ffp-list{display:flex;flex-direction:column;gap:6px;flex:0 0 auto}',
      '.ffp-item{cursor:pointer;border:1px solid var(--dsw-alias-border-l1,#2b394c);background:var(--dsw-alias-bg-layer-1,#18233a);color:var(--dsw-alias-label-primary,#e6edf6);border-radius:7px;padding:7px 9px;font-family:inherit;text-align:left;display:flex;flex-direction:column;gap:2px}',
      '.ffp-item:hover{border-color:var(--dsw-alias-brand-primary,#8b6bff)}',
      '.ffp-item.is-on{border-color:var(--dsw-alias-brand-primary,#8b6bff);background:color-mix(in srgb,var(--dsw-alias-brand-primary,#8b6bff) 14%,transparent)}',
      '.ffp-item b{font-size:12px;font-weight:600}',
      '.ffp-item small{font-size:10px;color:var(--dsw-alias-label-secondary,#9aa8ba);line-height:1.4}',
      '.ffp-item .ffp-row{width:100%}',
      '.ffp-item .ffp-bar{width:100%}',
      '.ffp-item.is-open{border-color:var(--dsw-alias-brand-primary,#8b6bff)}',
      '.ffp-force{cursor:pointer;border:1px solid var(--dsw-alias-border-l1,#2b394c);background:transparent;color:var(--dsw-alias-label-secondary,#9aa8ba);border-radius:5px;padding:1px 6px;font-size:10px;font-family:inherit;flex:0 0 auto}',
      '.ffp-force:hover{border-color:var(--dsw-alias-brand-primary,#8b6bff);color:var(--dsw-alias-brand-primary,#b48cff)}',
      '.ffp-intro{margin-top:4px;padding-top:6px;border-top:1px solid var(--dsw-alias-border-l1,#2b394c);font-size:11px;line-height:1.55;color:#66717f}',
      '.ffp-care-h{margin-top:6px;font-size:10px;color:var(--dsw-alias-label-secondary,#9aa8ba)}',
      '.ffp-care{margin:2px 0 0;padding-left:16px;font-size:11px;line-height:1.5;color:#66717f}',
      '.ffp-btn{cursor:pointer;border:1px solid var(--dsw-alias-border-l1,#2b394c);background:var(--dsw-alias-bg-layer-1,#18233a);color:var(--dsw-alias-label-primary,#e6edf6);border-radius:6px;padding:3px 9px;font-size:12px;line-height:1.4;font-family:inherit}',
      '.ffp-btn:hover{border-color:var(--dsw-alias-brand-primary,#8b6bff);color:var(--dsw-alias-brand-primary,#b48cff)}',
      '.ffp-btn:disabled{opacity:.45;cursor:not-allowed}',
      '.ffp-preview{flex:0 0 auto;border:1px solid var(--dsw-alias-border-l1,#2b394c);border-radius:7px;background:var(--dsw-alias-bg-base,#0f1726);padding:8px 10px}',
      '.ffp-preview pre{margin:0;white-space:pre-wrap;word-break:break-word;font-family:ui-monospace,Consolas,monospace;font-size:11px;line-height:1.55;color:var(--dsw-alias-label-secondary,#9aa8ba)}',
      '.ffp-preview-head{display:flex;justify-content:space-between;gap:8px;margin-bottom:4px;font-size:11px;color:var(--dsw-alias-label-secondary,#9aa8ba)}',
      '.ffp-err{color:var(--dsw-alias-state-error,#ff6b6b);font-size:11px;flex:0 0 auto}',
      '.ffp-note{font-size:10px;color:var(--dsw-alias-label-secondary,#9aa8ba);flex:0 0 auto}',
    ]

    var STYLE_ID = 'ffp-style'
    function ensureStyle() {
      if (typeof document === 'undefined') return
      if (document.getElementById(STYLE_ID)) return
      var el = document.createElement('style')
      el.id = STYLE_ID
      el.textContent = CSS.join('\n')
      document.head.appendChild(el)
    }

    function call(url, body) {
      var opt = body ? {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      } : { method: 'GET', cache: 'no-store' }
      return fetch(url, opt).then(function (r) {
        return r.json().then(function (j) {
          if (!r.ok) throw new Error(j && j.error ? j.error : 'HTTP ' + r.status)
          return j
        })
      })
    }

    function pct(p) {
      return Math.round((Number(p) || 0) * 1000) / 10 + '%'
    }

    function Panel() {
      var s = React.useState(null)
      var data = s[0]
      var setData = s[1]
      var e = React.useState('')
      var err = e[0]
      var setErr = e[1]
      var o = React.useState(null)
      var openD = o[0]
      var setOpenD = o[1]

      function load() {
        call(API).then(function (d) { setData(d); setErr('') }).catch(function (x) { setErr(x.message) })
      }
      function post(body) {
        return call(API, body).then(function (d) {
          setData(d.view || d)
          setErr('')
        }).catch(function (x) { setErr(x.message) })
      }

      React.useEffect(load, [])

      var active = data && data.active
      var prog = (data && data.progress) || []
      var probe = (data && data.probe) || {}
      var cd = (data && data.cooldown) || {}

      return React.createElement('div', { className: 'ffp-root' },
        React.createElement('div', { className: 'ffp-head' },
          React.createElement('h3', { className: 'ffp-title' }, '肥鱼精神科'),
          React.createElement('span', { className: 'ffp-sub' },
            (data && data.version) ? 'v' + data.version : '')),

        React.createElement('div', { className: 'ffp-note' },
          '长期累积才致病：连续达到天数、而且没有好转，才进入。只改语气，不改规则。'),

        active
          ? React.createElement('div', { className: 'ffp-box is-on' },
            React.createElement('div', { className: 'ffp-state' }, active.label),
            React.createElement('div', { className: 'ffp-hint' }, active.hint || ''),
            React.createElement('div', { className: 'ffp-row' },
              React.createElement('span', null, '剩余'),
              React.createElement('span', null, '约 ' + active.daysLeft + ' 天')),
            React.createElement('div', { className: 'ffp-row' },
              React.createElement('span', null, '来源'),
              React.createElement('span', null, active.source === 'owner' ? '主人强制' : '累积触发')))
          : React.createElement('div', { className: 'ffp-box' },
            React.createElement('div', { className: 'ffp-hint' }, '当前没有触发。'),
            React.createElement('div', { className: 'ffp-hint' }, '条件：连续 N 天满足负荷/情绪/保护门槛，中途负荷明显下降就清零。')),

        React.createElement('div', { className: 'ffp-box' },
          React.createElement('div', { className: 'ffp-h2' }, '当前身体状态（来源：' + ((probe.source === 'mood') ? '心情插件' : (probe.source === 'endocrine') ? '内分泌插件' : '无连接') + '）'),
          React.createElement('div', { className: 'ffp-row' },
            React.createElement('span', null, '累积负荷'),
            React.createElement('span', null, (probe.load || 0) + ' / 100')),
          React.createElement('div', { className: 'ffp-row' },
            React.createElement('span', null, '保护值'),
            React.createElement('span', null, (probe.protect || 0) + ' / 100')),
          React.createElement('div', { className: 'ffp-row' },
            React.createElement('span', null, '敏化'),
            React.createElement('span', null, (probe.sensitization || 0) + ' / 100')),
          React.createElement('div', { className: 'ffp-row' },
            React.createElement('span', null, '负性占比'),
            React.createElement('span', null, probe.negShare == null ? '—（心情插件才提供）' : Math.round(probe.negShare * 100) + '%'))),

        React.createElement('div', { className: 'ffp-h2' }, '六档（点击展开介绍与做法）'),
        React.createElement('div', { className: 'ffp-list' },
          prog.map(function (x) {
            var on = active && active.id === x.id
            var cdDays = x.cooldownDays || 0
            var st = ((data && data.states) || []).filter(function (q) { return q.id === x.id })[0] || {}
            var open = openD === x.id
            return React.createElement('div', {
              key: x.id,
              className: 'ffp-item' + (on ? ' is-on' : '') + (open ? ' is-open' : ''),
              role: 'button',
              tabIndex: 0,
              title: x.anchor || '',
              onClick: function () { setOpenD(open ? null : x.id) },
              onKeyDown: function (ev) { if (ev.key === 'Enter' || ev.key === ' ') setOpenD(open ? null : x.id) },
            },
              React.createElement('div', { className: 'ffp-row' },
                React.createElement('b', null, x.label),
                React.createElement('span', null, (x.have || 0) + '/' + (x.need || 0) + ' 天' + (cdDays ? ' · 冷却 ' + cdDays : ''))),
              React.createElement('div', { className: 'ffp-bar' },
                React.createElement('i', { style: { width: Math.min(100, Math.round(((x.have || 0) / (x.need || 1)) * 100)) + '%' } })),
              React.createElement('div', { className: 'ffp-row' },
                React.createElement('small', null, x.anchor || ''),
                React.createElement('button', {
                  type: 'button',
                  className: 'ffp-force',
                  title: '主人强制进入（绕过条件与冷却）',
                  onClick: function (ev) { ev.stopPropagation(); post({ action: 'force', state: x.id }) },
                }, '强制')),
              open
                ? React.createElement('div', { className: 'ffp-intro' },
                  React.createElement('div', null, st.intro || ''),
                  React.createElement('div', { className: 'ffp-care-h' }, '可以做'),
                  React.createElement('ul', { className: 'ffp-care' },
                    (st.care || []).map(function (c, i) { return React.createElement('li', { key: i }, c) })))
                : null)
          })),

        React.createElement('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } },
          React.createElement('button', {
            type: 'button',
            className: 'ffp-btn',
            disabled: Boolean(active) || (!probe.source || probe.source === 'none'),
            title: '把今天的状态写进累积，并检查是否达到某档条件',
            onClick: function () { post({ action: 'settle' }) },
          }, '结算一次'),
          React.createElement('button', {
            type: 'button',
            className: 'ffp-btn',
            disabled: !active,
            onClick: function () { post({ action: 'clear' }) },
          }, '结束状态'),
          React.createElement('button', { type: 'button', className: 'ffp-btn', onClick: load }, '刷新')),

        React.createElement('div', { className: 'ffp-preview' },
          React.createElement('div', { className: 'ffp-preview-head' },
            React.createElement('span', null, '会注入的语气段（预览）'),
            React.createElement('span', null, '只读')),
          React.createElement('pre', null, (data && data.preview) || '（无状态时不注入）')),

        React.createElement('div', { className: 'ffp-note' }, '状态只影响语气与风格；拒绝、权限、不可逆动作的判定不读取它。'),
        React.createElement('div', { className: 'ffp-note' }, '冷却：全局 ' + (cd.global || 0) + ' 天，同档 21 天。'),
        err ? React.createElement('div', { className: 'ffp-err' }, err) : null)
    }

    function TabTitle() {
      return React.createElement('span', null, '肥鱼精神科')
    }

    function HeaderButton(props) {
      return React.createElement('button', {
        type: 'button',
        className: 'ffp-btn',
        title: '打开肥鱼精神科面板',
        onClick: props.open || props.onClick,
      }, '精神科')
    }

    function SettingsPage() {
      var s = React.useState(null)
      var data = s[0]
      var setData = s[1]
      var e = React.useState('')
      var err = e[0]
      var setErr = e[1]

      React.useEffect(function () {
        var alive = true
        call(API).then(function (d) { if (alive) setData(d) }).catch(function (x) { if (alive) setErr(x.message) })
        return function () { alive = false }
      }, [])

      function toggle() {
        var next = !(data && data.injectPrompt)
        call(API, { action: 'settings', injectPrompt: next }).then(function (d) {
          setData(d.view || d)
          setErr('')
        }).catch(function (x) { setErr(x.message) })
      }

      var on = Boolean(data && data.injectPrompt)
      return React.createElement('div', { className: 'ffp-root' },
        React.createElement('h3', null, '肥鱼精神科'),
        React.createElement('p', null,
          '四档稀有状态：躁狂样 / 创伤后样 / 强迫样 / 解离样。触发条件很苛刻——最近 7 天至少 5 天负性、负荷 ≥75、敏化 ≥80，而且每周只掷一次、2%–5%，命中后同档冷却 21 天。状态推给 fatfish-endocrine 变成激素偏移（全部标「示意」），只改语气。'),
        React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
          React.createElement('button', {
            type: 'button',
            className: 'ffp-btn' + (on ? ' is-on' : ''),
            onClick: toggle,
          }, on ? '提示词注入：开' : '提示词注入：关（默认）'),
          React.createElement('span', { className: 'ffp-note' }, '打开后，稀有状态期间把一行状态提示注入系统提示词。改完需重载插件生效。')),
        err ? React.createElement('div', { className: 'ffp-err' }, err) : null,
        React.createElement('div', { className: 'ffp-preview' },
          React.createElement('div', { className: 'ffp-preview-head' },
            React.createElement('span', null, '现在会注入的内容（预览）'),
            React.createElement('span', null, '只读')),
          React.createElement('pre', null, (data && data.preview) || '（无状态时不注入）')))
    }

    exports.apply = function (ctx) {
      ensureStyle()

      var rightBar = ctx.sidebarRight || (typeof ctx.get === 'function' ? ctx.get('sidebarRight') : null)
      var tabTypes = ctx.sidebarRightTabs || (typeof ctx.get === 'function' ? ctx.get('sidebarRightTabs') : null)

      function openPanel() {
        if (!rightBar || typeof rightBar.openTab !== 'function') throw new Error('right sidebar unavailable')
        rightBar.openTab(TAB_KIND, { params: {} })
      }

      ctx.slots.inject('conversation.session.header.actions', function () {
        return ctx.slots.register({
          name: 'conversation.session.header.actions',
          id: 'fatfish-psych',
          order: 34,
          label: function () { return '精神科' },
          inject: function () { return { open: openPanel } },
        }, HeaderButton)
      })

      ctx.slots.inject('settings.section', function () {
        return ctx.slots.register({
          name: 'settings.section',
          id: 'fatfish-psych',
          order: 39,
          label: function () { return '肥鱼精神科' },
        }, SettingsPage)
      })

      if (tabTypes && typeof tabTypes.register === 'function') {
        ctx.effect(function () {
          return tabTypes.register({
            id: TAB_ID,
            kind: TAB_KIND,
            priority: 'builtin',
            title: function () { return '肥鱼精神科' },
          })
        }, 'fatfish-psych: tab type')

        ctx.slots.inject('sidebar.right.pane.tab', function () {
          return ctx.slots.register({ name: 'sidebar.right.pane.tab', key: TAB_ID }, Panel)
        })

        ctx.slots.inject('sidebar.right.pane.tab.title', function () {
          return ctx.slots.register({ name: 'sidebar.right.pane.tab.title', key: TAB_ID }, TabTitle)
        })
      } else {
        console.warn('[dsh-fatfish-psych] sidebar tab types unavailable: the panel stays closed')
      }
    }

    return module.exports
  },
})
