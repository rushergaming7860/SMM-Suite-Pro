import React, { useEffect, useState, useRef } from 'react';
import { useEditor, EditorContent, ReactNodeViewRenderer, NodeViewWrapper } from '@tiptap/react';
import { Node, mergeAttributes } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import Highlight from '@tiptap/extension-highlight';
import Link from '@tiptap/extension-link';
import TextAlign from '@tiptap/extension-text-align';
import { Bold, Italic, List, ListOrdered, Heading1, Heading2, Heading3, Undo, Redo, MoreVertical, ArrowRight, ArrowLeft, Trash2, Plus, X, ChevronDown, Highlighter, Link as LinkIcon, Copy, Check, Globe, Pencil, AlignLeft, AlignCenter, AlignRight, Printer, Image as ImageIcon } from 'lucide-react';

// ─── Mini Toolbar Button ───
const ToolBtn = ({ onClick, active, children, title }) => (
    <button
        onClick={onClick}
        title={title}
        style={{
            padding: '4px 6px', borderRadius: 4, border: 'none', cursor: 'pointer',
            background: active ? 'rgba(170,181,196,0.22)' : 'transparent',
            color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            transition: 'all .12s',
        }}
        onMouseEnter={e => { if (!active) e.currentTarget.style.background = 'rgba(255,255,255,0.06)'; }}
        onMouseLeave={e => { if (!active) e.currentTarget.style.background = 'transparent'; }}
    >
        {children}
    </button>
);

// ─── Bookmark Node Component ───
const BookmarkComponent = (props) => {
    const { node, updateAttributes, deleteNode, extension } = props;
    const url = node.attrs.url;
    const [inputValue, setInputValue] = useState(url);
    const [copied, setCopied] = useState(false);
    const [isManualEditing, setIsManualEditing] = useState(false);
    const [showMenu, setShowMenu] = useState(false);
    const menuRef = useRef(null);

    useEffect(() => {
        setInputValue(url || '');
        setIsManualEditing(false);
    }, [url]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (menuRef.current && !menuRef.current.contains(event.target)) {
                setShowMenu(false);
            }
        };
        if (showMenu) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [showMenu]);

    const isEditing = !url || isManualEditing;

    if (isEditing) {
        return (
            <NodeViewWrapper style={{ display: 'inline-block', width: '100%', margin: '8px 0' }}>
                <div style={{ background: 'var(--bg-surface)', padding: '6px 12px', borderRadius: 8, border: '1px solid var(--border-highlight)', display: 'flex', alignItems: 'center' }}>
                    <input
                        autoFocus
                        value={inputValue}
                        onChange={e => setInputValue(e.target.value)}
                        placeholder="Paste link and press Enter..."
                        style={{ background: 'transparent', border: 'none', outline: 'none', color: 'var(--text-primary)', fontSize: 13, flex: 1, padding: 0 }}
                        onKeyDown={e => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                if (inputValue) {
                                    updateAttributes({ url: inputValue });
                                    setIsManualEditing(false);
                                } else {
                                    deleteNode();
                                }
                            }
                        }}
                    />
                    <button
                        onClick={() => {
                            if (url && isManualEditing) {
                                setInputValue(url);
                                setIsManualEditing(false);
                            } else {
                                deleteNode();
                            }
                        }}
                        title="Cancel"
                        style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex' }}
                    >
                        <X size={14} />
                    </button>
                </div>
            </NodeViewWrapper>
        );
    }

    let domain = url;
    let favicon = '';
    try {
        const urlObj = new URL(url);
        domain = urlObj.hostname.replace('www.', '');
        favicon = `https://www.google.com/s2/favicons?sz=64&domain=${urlObj.hostname}`;
    } catch (e) { }

    return (
        <NodeViewWrapper style={{ display: 'inline-block', width: '100%', maxWidth: '300px', margin: '8px 0' }}>
            <div
                style={{
                    background: 'var(--bg-surface)', border: '1px solid var(--border-highlight)', borderRadius: 8, padding: '8px 12px',
                    display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer'
                }}
                onClick={(e) => {
                    e.stopPropagation();
                    if (extension.options.onOpenLink) {
                        extension.options.onOpenLink(url);
                    }
                }}
            >
                {favicon ? (
                    <img src={favicon} alt="" style={{ width: 18, height: 18, borderRadius: '50%', flexShrink: 0 }} onError={(e) => { e.target.style.display = 'none'; }} />
                ) : (
                    <Globe size={18} color="#71717a" style={{ flexShrink: 0 }} />
                )}

                <div style={{ flex: 1, overflow: 'hidden' }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{domain}</div>
                    <div style={{ fontSize: 10, color: 'var(--text-tertiary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{url}</div>
                </div>

                <div style={{ position: 'relative' }} ref={menuRef}>
                    <div
                        onClick={(e) => {
                            e.stopPropagation();
                            setShowMenu(!showMenu);
                        }}
                        title="Actions"
                        style={{ background: 'var(--bg-surface)', border: 'none', borderRadius: 6, padding: 6, color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', transition: 'all .1s' }}
                        onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.1)'; e.currentTarget.style.color = '#fff'; }}
                        onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; e.currentTarget.style.color = '#a1a1aa'; }}
                    >
                        <MoreVertical size={14} />
                    </div>

                    {showMenu && (
                        <div style={{
                            position: 'absolute', top: '100%', right: 0, marginTop: 4, zIndex: 100,
                            background: 'var(--bg-card)', border: '1px solid var(--border-highlight)', borderRadius: 8,
                            boxShadow: '0 8px 24px rgba(0,0,0,0.5)', minWidth: 120, padding: 4,
                        }}>
                            <div
                                onClick={(e) => {
                                    e.stopPropagation();
                                    navigator.clipboard.writeText(url);
                                    setCopied(true);
                                    setTimeout(() => setCopied(false), 2000);
                                    setShowMenu(false);
                                }}
                                style={{ padding: '7px 10px', borderRadius: 5, cursor: 'pointer', fontSize: 11, color: copied ? '#34d399' : '#e4e4e7', display: 'flex', alignItems: 'center', gap: 8 }}
                                onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'}
                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                            >
                                {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? 'Copied!' : 'Copy Link'}
                            </div>
                            <div
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setInputValue(url || '');
                                    setIsManualEditing(true);
                                    setShowMenu(false);
                                }}
                                style={{ padding: '7px 10px', borderRadius: 5, cursor: 'pointer', fontSize: 11, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 8 }}
                                onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'}
                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                            >
                                <Pencil size={12} /> Edit Link
                            </div>
                            <div style={{ height: 1, background: 'var(--bg-surface-hover)', margin: '2px 0' }} />
                            <div
                                onClick={(e) => {
                                    e.stopPropagation();
                                    deleteNode();
                                }}
                                style={{ padding: '7px 10px', borderRadius: 5, cursor: 'pointer', fontSize: 11, color: '#fb7185', display: 'flex', alignItems: 'center', gap: 8 }}
                                onMouseEnter={e => e.currentTarget.style.background = 'rgba(251,113,133,0.1)'}
                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                            >
                                <Trash2 size={12} /> Delete Box
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </NodeViewWrapper>
    );
};

const BookmarkExtension = Node.create({
    name: 'bookmark',
    group: 'block',
    atom: true,
    addOptions() { return { onOpenLink: null }; },
    addAttributes() {
        return {
            url: { 
                default: '',
                parseHTML: element => element.getAttribute('data-url') || element.getAttribute('url'),
                renderHTML: attributes => { return { 'data-url': attributes.url }; }
            },
            uid: { default: '' },
        };
    },
    parseHTML() { return [{ tag: 'div[data-bookmark]' }]; },
    renderHTML({ HTMLAttributes }) { 
        const url = HTMLAttributes['data-url'] || '';
        let domain = url;
        let hrefUrl = url;
        try {
            // Force absolute protocol for PDF click capability inside exported docs
            const urlObj = new URL(url.startsWith('http') ? url : 'https://' + url);
            domain = urlObj.hostname.replace('www.', '');
            hrefUrl = urlObj.toString();
        } catch (e) { }
        
        return ['div', mergeAttributes(HTMLAttributes, { 'data-bookmark': '', style: 'border: 1px solid #eaeaea; padding: 10px; border-radius: 6px; margin: 12px 0; max-width: 320px; background: #fdfdfd; display: block;' }), 
            ['a', { href: hrefUrl, style: 'font-weight: 600; font-size: 14px; color: #0000ee; text-decoration: underline; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; pointer-events: auto !important;' }, domain],
            ['div', { style: 'font-size: 11px; color: #666666; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-top: 2px;' }, url]
        ]; 
    },
    addNodeView() { return ReactNodeViewRenderer(BookmarkComponent); }
});

const InlineImageExtension = Node.create({
    name: 'image',
    group: 'block',
    draggable: true,
    selectable: true,
    atom: true,
    addAttributes() {
        return {
            src: { default: null },
            alt: { default: null },
            title: { default: null },
        };
    },
    parseHTML() {
        return [{ tag: 'img[src]' }];
    },
    renderHTML({ HTMLAttributes }) {
        return ['img', mergeAttributes(HTMLAttributes)];
    },
    addCommands() {
        return {
            setImage: attributes => ({ commands }) => {
                if (!attributes?.src) return false;
                return commands.insertContent({ type: this.name, attrs: attributes });
            },
        };
    },
});

// ─── Notes Editor Component ───
const NotesEditor = ({ brandId, brandName, allBrands = [], onOpenLink }) => {
    const [notes, setNotes] = useState([]);
    const [activeNoteId, setActiveNoteId] = useState(null);
    const [menuOpen, setMenuOpen] = useState(null); // noteId for which menu is open
    const [moveMenuOpen, setMoveMenuOpen] = useState(null);
    const [activeFilter, setActiveFilter] = useState('Pending');
    const [draggedNoteId, setDraggedNoteId] = useState(null);
    const [dragOverNoteId, setDragOverNoteId] = useState(null);
    const menuRef = useRef(null);

    // Status filter config
    const FILTER_TABS = [
        { key: 'Pending', label: 'Working', color: '#fcd34d' },
        { key: 'Important', label: 'Important', color: '#fca5a5' },
        { key: 'Completed', label: 'Done', color: '#6ee7b7' },
    ];
    const getStatusColor = (status) => (
        status === 'Completed' ? '#6ee7b7' : status === 'Important' ? '#fca5a5' : '#fcd34d'
    );

    // Load notes for this brand
    const loadNotes = async () => {
        if (window.electronAPI?.getNotes) {
            const all = await window.electronAPI.getNotes(brandId);
            // Sort by position field if available, otherwise by updatedAt
            const sorted = (all || []).sort((a, b) => {
                if (a.position !== undefined && b.position !== undefined) return a.position - b.position;
                return new Date(b.updatedAt) - new Date(a.updatedAt);
            });
            setNotes(sorted);
        }
    };

    useEffect(() => {
        loadNotes();
    }, [brandId]);

    // Close menu on outside click
    useEffect(() => {
        const handler = (e) => {
            if (menuRef.current && !menuRef.current.contains(e.target)) {
                setMenuOpen(null);
                setMoveMenuOpen(null);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    const activeNote = notes.find(n => n.id === activeNoteId);

    // Filter notes based on active filter
    const filteredNotes = notes.filter(n => n.status === activeFilter);

    // Filter counts
    const filterCounts = {
        Pending: notes.filter(n => n.status === 'Pending').length,
        Important: notes.filter(n => n.status === 'Important').length,
        Completed: notes.filter(n => n.status === 'Completed').length,
    };

    const handleCreateNote = async () => {
        if (window.electronAPI?.saveNote) {
            const newNote = {
                id: `note-${Date.now()}`,
                brandId,
                brandName,
                title: 'Untitled Note',
                content: '',
                status: activeFilter,
                position: notes.length,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
            };
            await window.electronAPI.saveNote(newNote);
            await loadNotes();
            setActiveNoteId(newNote.id);
        }
    };

    const handleDeleteNote = async (noteId) => {
        if (window.electronAPI?.deleteNote) {
            await window.electronAPI.deleteNote(noteId);
            if (activeNoteId === noteId) setActiveNoteId(null);
            setMenuOpen(null);
            await loadNotes();
        }
    };

    const handleMoveNote = async (noteId, targetBrandId, targetBrandName) => {
        if (window.electronAPI?.moveNote) {
            await window.electronAPI.moveNote(noteId, targetBrandId, targetBrandName);
            setMenuOpen(null);
            setMoveMenuOpen(null);
            if (activeNoteId === noteId) setActiveNoteId(null);
            await loadNotes();
        }
    };

    const handleSaveContent = async (noteId, content, title, status) => {
        if (window.electronAPI?.saveNote) {
            const note = notes.find(n => n.id === noteId);
            if (!note) return;
            const updated = {
                ...note,
                content: content !== undefined ? content : note.content,
                title: title !== undefined ? title : note.title,
                status: status !== undefined ? status : note.status,
                updatedAt: new Date().toISOString(),
            };
            await window.electronAPI.saveNote(updated);
            setNotes(prev => prev.map(n => n.id === noteId ? updated : n));
        }
    };

    const normalizeExportHtml = async (rawHtml) => {
        const tempElement = document.createElement('div');
        tempElement.innerHTML = String(rawHtml || '');

        // Strip layout-breaking inline styles copied from external websites.
        tempElement.querySelectorAll('*').forEach((el) => {
            if (!(el instanceof HTMLElement)) return;
            const s = el.style;
            if (!s) return;

            s.removeProperty('break-before');
            s.removeProperty('break-after');
            s.removeProperty('break-inside');
            s.removeProperty('page-break-before');
            s.removeProperty('page-break-after');
            s.removeProperty('page-break-inside');
            s.removeProperty('position');
            s.removeProperty('top');
            s.removeProperty('left');
            s.removeProperty('right');
            s.removeProperty('bottom');
            s.removeProperty('transform');
            s.removeProperty('translate');
            s.removeProperty('height');
            s.removeProperty('min-height');
            s.removeProperty('max-height');
            s.removeProperty('overflow');

            if ((el.tagName || '').toLowerCase() === 'img') {
                s.display = 'block';
                s.maxWidth = '100%';
                s.height = 'auto';
                s.margin = '10px 0';
            }
        });

        tempElement.querySelectorAll('a').forEach(anchor => {
            const href = anchor.getAttribute('href');
            if (href) {
                const absoluteHref = (/^https?:\/\//i.test(href) || /^mailto:/i.test(href)) ? href : ('https://' + href);
                anchor.setAttribute('href', absoluteHref);
            }
            anchor.setAttribute('data-link', 'true');
            anchor.setAttribute('target', '_blank');
            anchor.style.pointerEvents = 'auto';
            anchor.style.cursor = 'pointer';
            anchor.style.textDecoration = 'underline';
            anchor.style.color = '#0000EE';
        });

        const toDataUrl = (blob) => new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => resolve('');
            reader.readAsDataURL(blob);
        });

        const images = Array.from(tempElement.querySelectorAll('img'));
        for (const img of images) {
            const src = String(img.getAttribute('src') || '').trim();
            if (!src) continue;
            if (src.startsWith('blob:')) {
                try {
                    const res = await fetch(src);
                    const blob = await res.blob();
                    const dataUrl = await toDataUrl(blob);
                    if (dataUrl) img.setAttribute('src', dataUrl);
                } catch (_) {
                    // Keep original src if conversion fails.
                }
            }
        }

        return tempElement.innerHTML;
    };

    const handlePrintNoteFromList = async (note) => {
        if (!note) return;
        const sanitizedContent = await normalizeExportHtml(String(note.content || ''));
        if (window.electronAPI?.exportNotePdf) {
            const res = await window.electronAPI.exportNotePdf({
                title: note.title || 'Untitled Note',
                html: sanitizedContent,
            });
            if (res?.success || res?.canceled) return;
        }

        const printDiv = document.createElement('div');
        printDiv.className = 'print-container-frame';
        printDiv.innerHTML = `
            <div style="padding: 40px; color: black; background: white; font-family: sans-serif; user-select: text !important; -webkit-user-select: text !important; pointer-events: auto !important;">
                <h1 style="border-bottom: 2px solid #eaeaea; padding-bottom: 15px; margin-bottom: 25px; font-size: 28px; font-weight: bold; user-select: text !important; -webkit-user-select: text !important;">${note.title || 'Untitled Note'}</h1>
                <div class="ProseMirror" style="line-height: 1.7; font-size: 16px; user-select: text !important; -webkit-user-select: text !important; pointer-events: auto !important;">${sanitizedContent}</div>
            </div>
        `;
        document.body.appendChild(printDiv);
        document.body.classList.add('printing-active');
        setTimeout(() => {
            window.print();
            document.body.removeChild(printDiv);
            document.body.classList.remove('printing-active');
        }, 120);
    };

    // --- Drag & Drop Handlers for Notes Reorder ---
    const handleNoteDragStart = (e, noteId) => {
        setDraggedNoteId(noteId);
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', noteId);
        // Make drag image slightly transparent
        if (e.currentTarget) {
            setTimeout(() => {
                e.currentTarget.style.opacity = '0.4';
            }, 0);
        }
    };

    const handleNoteDragEnd = (e) => {
        e.currentTarget.style.opacity = '1';
        setDraggedNoteId(null);
        setDragOverNoteId(null);
    };

    const handleNoteDragOver = (e, noteId) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (dragOverNoteId !== noteId) setDragOverNoteId(noteId);
    };

    const handleNoteDrop = async (e, targetNoteId) => {
        e.preventDefault();
        setDragOverNoteId(null);
        if (!draggedNoteId || draggedNoteId === targetNoteId) return;

        // Work on the full notes array (not filtered) to maintain correct positions
        const sourceIdx = notes.findIndex(n => n.id === draggedNoteId);
        const targetIdx = notes.findIndex(n => n.id === targetNoteId);
        if (sourceIdx === -1 || targetIdx === -1) return;

        const reordered = [...notes];
        const [moved] = reordered.splice(sourceIdx, 1);
        reordered.splice(targetIdx, 0, moved);

        // Update positions and save each changed note
        const updated = reordered.map((n, i) => ({ ...n, position: i }));
        setNotes(updated);

        // Persist all position changes
        if (window.electronAPI?.saveNote) {
            for (const note of updated) {
                await window.electronAPI.saveNote(note);
            }
        }

        setDraggedNoteId(null);
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 0, background: 'transparent', minHeight: 0 }}>
            {/* Notes List Header */}
            <div style={{
                padding: '0 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                borderBottom: '1px solid var(--border-highlight)', flexShrink: 0, height: 44, background: 'transparent'
            }}>
                <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: '.11em', textTransform: 'uppercase', color: 'var(--text-tertiary)', fontFamily: "'Geist Mono', monospace" }}>
                    Notes ({notes.length})
                </span>
                <button onClick={handleCreateNote} title="New Note"
                    style={{
                        padding: '3px 8px', borderRadius: 5, border: '1px solid var(--border-highlight)', cursor: 'pointer',
                        background: 'rgba(170,181,196,0.14)', color: 'var(--text-primary)', fontSize: 10, fontWeight: 600,
                        display: 'flex', alignItems: 'center', gap: 4, transition: 'all .12s',
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(170,181,196,0.22)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'rgba(170,181,196,0.14)'}
                >
                    <Plus size={11} /> New
                </button>
            </div>

            {/* Filter Tabs Row */}
            {!activeNote && notes.length > 0 && (
                <div style={{
                    display: 'flex', flexShrink: 0, alignItems: 'stretch',
                    borderBottom: '1px solid var(--border-highlight)', background: 'transparent',
                    height: 30,
                }}>
                    {FILTER_TABS.map((ft, i) => {
                        const isActive = activeFilter === ft.key;
                        return (
                            <React.Fragment key={ft.key}>
                                {i > 0 && (
                                    <div style={{ width: 1, background: 'rgba(255,255,255,0.08)', alignSelf: 'stretch' }} />
                                )}
                                <button
                                    onClick={() => setActiveFilter(ft.key)}
                                    style={{
                                        flex: 1, border: 'none', cursor: 'pointer',
                                        fontSize: 9, fontWeight: 700, letterSpacing: '.04em',
                                        fontFamily: "'Geist Mono', monospace",
                                        background: 'transparent',
                                        color: isActive ? '#e4e4e7' : 'var(--text-dim)',
                                        transition: 'color .12s',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                                        padding: 0,
                                    }}
                                    onMouseEnter={e => { if (!isActive) e.currentTarget.style.color = 'var(--text-secondary)'; }}
                                    onMouseLeave={e => { if (!isActive) e.currentTarget.style.color = 'var(--text-dim)'; }}
                                >
                                    {ft.label}
                                    <span style={{
                                        width: 22, height: 14, padding: 0, borderRadius: 999,
                                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                                        fontSize: 8, fontWeight: 700, lineHeight: 1,
                                        fontVariantNumeric: 'tabular-nums',
                                        color: ft.color,
                                        background: `${ft.color}22`,
                                        border: `1px solid ${ft.color}88`
                                    }}>
                                        {filterCounts[ft.key]}
                                    </span>
                                </button>
                            </React.Fragment>
                        );
                    })}
                </div>
            )}

            {/* Notes List (vertical with drag-drop) */}
            {filteredNotes.length > 0 && !activeNote && (
                <div style={{
                    flex: 1, overflowY: 'auto', padding: '10px 10px',
                    display: 'flex', flexDirection: 'column', gap: 4,
                }}>
                    {filteredNotes.map((note, idx) => (
                        <div
                            key={note.id}
                            style={{ position: 'relative' }}
                            draggable
                            onDragStart={(e) => handleNoteDragStart(e, note.id)}
                            onDragEnd={handleNoteDragEnd}
                            onDragOver={(e) => handleNoteDragOver(e, note.id)}
                            onDrop={(e) => handleNoteDrop(e, note.id)}
                        >
                            {/* Drop indicator line */}
                            {dragOverNoteId === note.id && draggedNoteId !== note.id && (
                                <div style={{
                                    position: 'absolute', top: -2, left: 8, right: 8, height: 2,
                                    background: 'var(--border-highlight)', borderRadius: 99, zIndex: 10,
                                    boxShadow: '0 0 6px rgba(210,216,226,0.28)'
                                }} />
                            )}
                            <div
                                onClick={() => setActiveNoteId(note.id)}
                                style={{
                                    padding: '8px 12px', borderRadius: 8, cursor: 'pointer',
                                    background: draggedNoteId === note.id ? 'rgba(170,181,196,0.07)' : (activeNoteId === note.id ? 'rgba(170,181,196,0.13)' : 'rgba(255,255,255,0.03)'),
                                    border: '1px solid',
                                    borderColor: activeNoteId === note.id ? 'var(--border-highlight)' : 'var(--border-subtle)',
                                    transition: 'all .15s', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                    opacity: draggedNoteId === note.id ? 0.4 : 1,
                                }}
                            >
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                                        <div style={{ width: 6, height: 6, borderRadius: '50%', flexShrink: 0, background: getStatusColor(note.status) }} />
                                        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                                            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {note.title || 'Untitled Note'}
                                            </div>
                                            <span style={{ marginTop: 2, fontSize: 10, color: 'var(--text-tertiary)', fontFamily: "'Geist Mono', monospace" }}>
                                                {new Date(note.updatedAt || note.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                                <button
                                    onClick={(e) => { 
                                        e.stopPropagation(); 
                                        e.preventDefault(); 
                                        if (menuOpen !== note.id) {
                                            const rect = e.currentTarget.getBoundingClientRect();
                                            window.__smmNotesMenuUp = (window.innerHeight - rect.bottom) < 260;
                                        }
                                        setMenuOpen(menuOpen === note.id ? null : note.id); 
                                        setMoveMenuOpen(null); 
                                    }}
                                    onMouseDown={(e) => e.stopPropagation()}
                                    style={{ padding: '5px', borderRadius: 5, display: 'inline-flex', color: 'var(--text-secondary)', cursor: 'pointer', border: 'none', background: 'transparent', transition: 'all .1s', flexShrink: 0 }}
                                    onMouseEnter={e => { e.currentTarget.style.color = '#f4f4f5'; e.currentTarget.style.background = 'rgba(255,255,255,0.12)'; }}
                                    onMouseLeave={e => { e.currentTarget.style.color = '#a1a1aa'; e.currentTarget.style.background = 'transparent'; }}
                                >
                                    <MoreVertical size={14} />
                                </button>
                            </div>

                            {/* Context Menu */}
                            {menuOpen === note.id && (
                                <div ref={menuRef} style={{
                                    position: 'absolute', 
                                    top: window.__smmNotesMenuUp ? 'auto' : '100%', 
                                    bottom: window.__smmNotesMenuUp ? '100%' : 'auto', 
                                    right: 0, 
                                    marginTop: window.__smmNotesMenuUp ? 0 : 4,
                                    marginBottom: window.__smmNotesMenuUp ? 4 : 0,
                                    zIndex: 100,
                                    background: 'var(--bg-elev-2)', border: '1px solid var(--border-subtle)', borderRadius: 8,
                                    boxShadow: '0 8px 24px rgba(0,0,0,0.5)', minWidth: 160, padding: 4,
                                }}>
                                    {/* Status Section */}
                                    <div style={{ padding: '4px 8px', fontSize: 9, fontWeight: 700, color: 'var(--text-tertiary)', letterSpacing: '.08em', textTransform: 'uppercase', fontFamily: "'Geist Mono', monospace" }}>Status</div>
                                    {['Completed', 'Pending', 'Important'].map(st => (
                                        <div
                                            key={st}
                                            onClick={(e) => { e.stopPropagation(); handleSaveContent(note.id, note.content, note.title, st); setMenuOpen(null); }}
                                            style={{
                                                padding: '6px 10px', borderRadius: 5, cursor: 'pointer', fontSize: 11,
                                                color: note.status === st ? 'var(--text-primary)' : 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 7,
                                                transition: 'background .1s',
                                                background: note.status === st ? 'rgba(170,181,196,0.12)' : 'transparent'
                                            }}
                                            onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'}
                                            onMouseLeave={e => e.currentTarget.style.background = note.status === st ? 'rgba(170,181,196,0.12)' : 'transparent'}
                                        >
                                            <div style={{ width: 6, height: 6, borderRadius: '50%', background: st === 'Completed' ? '#6ee7b7' : st === 'Pending' ? '#fcd34d' : '#fca5a5' }} />
                                            Mark as {st === 'Completed' ? 'Done' : st === 'Pending' ? 'Working' : st}
                                        </div>
                                    ))}

                                    <div style={{ height: 1, background: 'var(--bg-surface-hover)', margin: '4px 0' }} />

                                    {/* Move to Brand */}
                                    <div
                                        onClick={(e) => { e.stopPropagation(); setMoveMenuOpen(!moveMenuOpen); }}
                                        style={{
                                            padding: '7px 10px', borderRadius: 5, cursor: 'pointer', fontSize: 11,
                                            color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 7,
                                            transition: 'background .1s',
                                        }}
                                        onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'}
                                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                    >
                                        <ArrowRight size={12} /> Move to Brand <ChevronDown size={10} style={{ marginLeft: 'auto' }} />
                                    </div>

                                    {moveMenuOpen && (
                                        <div style={{ padding: '2px 6px', maxHeight: 150, overflowY: 'auto' }}>
                                            {allBrands.filter(b => b.id !== brandId).map(b => (
                                                <div key={b.id}
                                                    onClick={() => handleMoveNote(note.id, b.id, b.name)}
                                                    style={{
                                                        padding: '6px 10px', borderRadius: 4, cursor: 'pointer', fontSize: 11,
                                                        color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6,
                                                    }}
                                                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(170,181,196,0.2)'}
                                                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                                >
                                                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: b.color || 'var(--text-secondary)', flexShrink: 0 }} />
                                                    {b.name}
                                                </div>
                                            ))}
                                            {allBrands.filter(b => b.id !== brandId).length === 0 && (
                                                <div style={{ padding: '6px 10px', fontSize: 10, color: 'var(--text-tertiary)' }}>No other brands</div>
                                            )}
                                        </div>
                                    )}

                                    <div style={{ height: 1, background: 'var(--bg-surface-hover)', margin: '4px 0' }} />

                                    {/* Print Option inside Dots */}
                                    <div
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handlePrintNoteFromList(note);
                                            setMenuOpen(null);
                                        }}
                                        style={{
                                            padding: '7px 10px', borderRadius: 5, cursor: 'pointer', fontSize: 11,
                                            color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 7,
                                            transition: 'background .1s',
                                        }}
                                        onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'}
                                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                    >
                                        <Printer size={12} /> Print / Export PDF
                                    </div>

                                    <div style={{ height: 1, background: 'var(--bg-surface-hover)', margin: '2px 0' }} />

                                    {/* Send to Todo */}
                                    <div
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            window.dispatchEvent(new CustomEvent('add-todo', { detail: { title: note.title || 'Untitled Note' } }));
                                            setMenuOpen(null);
                                        }}
                                        style={{
                                            padding: '7px 10px', borderRadius: 5, cursor: 'pointer', fontSize: 11,
                                            color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 7,
                                            transition: 'background .1s',
                                        }}
                                        onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'}
                                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                    >
                                        <Check size={12} /> Send to To-Do
                                    </div>

                                    {/* Delete */}
                                    <div
                                        onClick={(e) => { e.stopPropagation(); handleDeleteNote(note.id); }}
                                        style={{
                                            padding: '7px 10px', borderRadius: 5, cursor: 'pointer', fontSize: 11,
                                            color: '#fb7185', display: 'flex', alignItems: 'center', gap: 7,
                                        }}
                                        onMouseEnter={e => e.currentTarget.style.background = 'rgba(251,113,133,0.1)'}
                                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                    >
                                        <Trash2 size={12} /> Delete Note
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* Empty state for filtered view */}
            {filteredNotes.length === 0 && notes.length > 0 && !activeNote && (
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-tertiary)', fontSize: 11, flexDirection: 'column', gap: 4 }}>
                    <span>No {activeFilter} notes</span>
                    <button
                        onClick={() => setActiveFilter('All')}
                        style={{ fontSize: 10, color: 'var(--text-dim)' , background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline' }}
                    >Show all notes</button>
                </div>
            )}

            {/* Editor Area */}
            {activeNote ? (
                <NoteEditorPane
                    key={activeNote.id}
                    note={activeNote}
                    onSave={handleSaveContent}
                    onBack={() => setActiveNoteId(null)}
                    onOpenLink={onOpenLink}
                    normalizeExportHtml={normalizeExportHtml}
                />
            ) : notes.length === 0 ? (
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-tertiary)', fontSize: 12 }}>
                    Click + New to create a note
                </div>
            ) : null}
        </div>
    );
};

// ─── Individual Note Editor with TipTap ───
const NoteEditorPane = ({ note, onSave, onBack, onOpenLink, normalizeExportHtml }) => {
    const [title, setTitle] = useState(note.title || '');
    const [previewImage, setPreviewImage] = useState(null);
    const [imgZoom, setImgZoom] = useState(1);
    const [imgRotation, setImgRotation] = useState(0);
    const [highlightColor, setHighlightColor] = useState('#fbbf24');

    // Persist recent colors in localStorage so they don't reset
    const [recentColors, setRecentColors] = useState(() => {
        const saved = localStorage.getItem('smm-recent-colors-v3');
        return saved ? JSON.parse(saved) : ['#fbbf24', '#f87171', '#60a5fa', '#34d399', '#a78bfa'];
    });

    const [showRecentColors, setShowRecentColors] = useState(false);
    const [showPlusMenu, setShowPlusMenu] = useState(false);
    const [showAlignMenu, setShowAlignMenu] = useState(false);
    const saveTimerRefLocal = useRef(null);
    const plusMenuRef = useRef(null);
    const colorMenuRef = useRef(null);
    const alignMenuRef = useRef(null);
    const imageInputRef = useRef(null);
    const isMounted = useRef(false);

    useEffect(() => {
        // Delay to ensure initial TipTap normalizations are skipped
        setTimeout(() => {
            isMounted.current = true;
        }, 1000);
        
        return () => {
            isMounted.current = false;
        };
    }, []);

    const editor = useEditor({
        extensions: [
            StarterKit.configure({
                heading: { levels: [2, 3] },
            }),
            Placeholder.configure({
                placeholder: 'Start writing your notes here...',
            }),
            Highlight.configure({
                multicolor: true,
            }),
            Link.configure({
                openOnClick: false,
                autolink: true,
            }),
            BookmarkExtension.configure({
                onOpenLink: onOpenLink,
            }),
            TextAlign.configure({
                types: ['heading', 'paragraph'],
                alignments: ['left', 'center', 'right'],
            }),
            InlineImageExtension,
        ],
        content: note.content || '',
        editorProps: {
            handleClick(view, pos, event) {
                const target = event.target;
                if (target && target.tagName === 'A') {
                    const href = target.getAttribute('href');
                    if (href && onOpenLink) {
                        onOpenLink(href);
                        return true;
                    }
                }
                if (target && target.tagName === 'IMG') {
                    const src = target.getAttribute('src');
                    if (src) {
                        setPreviewImage(src);
                        setImgZoom(1);
                        setImgRotation(0);
                        return true;
                    }
                }
                return false;
            },
            attributes: {
                spellcheck: 'false',
                style: 'outline: none; min-height: 200px; padding: 0; font-size: 15px; line-height: 1.7; color: #e4e4e7;',
            },
        },
        onUpdate: ({ editor }) => {
            if (!isMounted.current) return; // Skip initial mount auto-saves
            // Auto-save with debounce
            if (saveTimerRefLocal.current) clearTimeout(saveTimerRefLocal.current);
            saveTimerRefLocal.current = setTimeout(() => {
                onSave(note.id, editor.getHTML(), title, note.status);
            }, 800);
        },
    });

    const insertImageAtCursor = (dataUrl, name = '') => {
        if (!editor || !dataUrl) return;
        editor.chain().focus().insertContent([
            { type: 'image', attrs: { src: dataUrl, alt: name || 'image' } },
            { type: 'paragraph' }
        ]).run();
    };

    const handleImageFileSelect = (file) => {
        if (!file) return;
        if (!String(file.type || '').startsWith('image/')) return;
        const reader = new FileReader();
        reader.onload = () => {
            const dataUrl = String(reader.result || '');
            if (dataUrl) insertImageAtCursor(dataUrl, file.name || 'image');
        };
        reader.readAsDataURL(file);
    };

    // Auto-save title changes
    useEffect(() => {
        if (saveTimerRefLocal.current) clearTimeout(saveTimerRefLocal.current);
        saveTimerRefLocal.current = setTimeout(() => {
            if (editor) onSave(note.id, editor.getHTML(), title, note.status);
        }, 800);
    }, [title]);

    // Click outside handler for dropdowns
    useEffect(() => {
        const handler = (e) => {
            if (plusMenuRef.current && !plusMenuRef.current.contains(e.target)) setShowPlusMenu(false);
            if (colorMenuRef.current && !colorMenuRef.current.contains(e.target)) setShowRecentColors(false);
            if (alignMenuRef.current && !alignMenuRef.current.contains(e.target)) setShowAlignMenu(false);
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    useEffect(() => {
        if (!editor) return;
        const dom = editor.view.dom;
        const onPasteImage = (e) => {
            const items = e?.clipboardData?.items;
            if (!items || !items.length) return;
            const imageItem = Array.from(items).find((it) => String(it.type || '').startsWith('image/'));
            if (!imageItem) return;
            const file = imageItem.getAsFile?.();
            if (!file) return;
            e.preventDefault();
            handleImageFileSelect(file);
        };
        dom.addEventListener('paste', onPasteImage, true);
        return () => dom.removeEventListener('paste', onPasteImage, true);
    }, [editor]);

    if (!editor) return null;

    const handleColorPick = (color, isFinal = false) => {
        setHighlightColor(color);
        if (!editor.state.selection.empty || editor.isActive('highlight')) {
            editor.chain().focus().setHighlight({ color: color + '40' }).run();
        }

        if (isFinal) {
            setRecentColors(prev => {
                // Helper to check if two colors are "too similar" (RGB distance)
                const isSimilar = (col1, col2) => {
                    const c = (hex) => {
                        const r = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
                        return r ? [parseInt(r[1], 16), parseInt(r[2], 16), parseInt(r[3], 16)] : [0, 0, 0];
                    };
                    const [r1, g1, b1] = c(col1);
                    const [r2, g2, b2] = c(col2);
                    // Match if Euclidean distance is small
                    return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2) < 40;
                };

                // Remove the new color OR any color that is "too similar" to it
                const filtered = prev.filter(c => !isSimilar(c, color));
                // Add new color to the top and keep only top 5 unique-ish colors
                const newList = [color, ...filtered].slice(0, 5);
                // Save to localStorage immediately
                localStorage.setItem('smm-recent-colors-v3', JSON.stringify(newList));
                return newList;
            });
            setShowRecentColors(false);
        }
    };

    const handlePrintNote = async () => {
        if (!editor) return;

        const contentHtml = editor.getHTML();
        const sanitizedContent = normalizeExportHtml
            ? await normalizeExportHtml(contentHtml)
            : contentHtml;
        if (window.electronAPI?.exportNotePdf) {
            const res = await window.electronAPI.exportNotePdf({
                title: title || 'Untitled Note',
                html: sanitizedContent,
            });
            if (res?.success || res?.canceled) return;
        }

        const printDiv = document.createElement('div');
        printDiv.className = 'print-container-frame';
        printDiv.innerHTML = `
            <div style="padding: 40px; color: black; background: white; font-family: sans-serif; user-select: text !important; -webkit-user-select: text !important; pointer-events: auto !important;">
                <h1 style="border-bottom: 2px solid #eaeaea; padding-bottom: 15px; margin-bottom: 25px; font-size: 28px; font-weight: bold; user-select: text !important; -webkit-user-select: text !important;">${title || 'Untitled Note'}</h1>
                <div class="ProseMirror" style="line-height: 1.7; font-size: 16px; user-select: text !important; -webkit-user-select: text !important; pointer-events: auto !important;">${sanitizedContent}</div>
            </div>
        `;
        document.body.appendChild(printDiv);
        document.body.classList.add('printing-active');
        setTimeout(() => {
            window.print();
            document.body.removeChild(printDiv);
            document.body.classList.remove('printing-active');
        }, 120);
    };

    return (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', padding: '12px 16px' }}>
            <style>{`
                @media print {
                    @page { size: A4; margin: 12mm; }
                    /* Completely detach interface height restrictions */
                    body.printing-active #root { display: none !important; }
                    body.printing-active { 
                        background: white !important; 
                        color: black !important; 
                        height: auto !important; 
                        min-height: 0 !important;
                        overflow: visible !important; 
                        -webkit-user-select: text !important;
                        user-select: text !important;
                    }
                    
                    .print-container-frame { 
                        display: block !important; 
                        width: 100% !important; 
                        height: auto !important; 
                        min-height: 0 !important;
                        overflow: visible !important; 
                        background: white !important; 
                    }

                    .print-container-frame > div {
                        height: auto !important;
                        min-height: 0 !important;
                        overflow: visible !important;
                    }

                    .print-container-frame,
                    .print-container-frame * {
                        -webkit-user-select: text !important;
                        user-select: text !important;
                        pointer-events: auto !important;
                    }

                    /* Neutralize pasted website print-break hints that create blank pages */
                    .print-container-frame .ProseMirror,
                    .print-container-frame .ProseMirror * {
                        break-before: auto !important;
                        break-after: auto !important;
                        break-inside: auto !important;
                        page-break-before: auto !important;
                        page-break-after: auto !important;
                        page-break-inside: auto !important;
                    }
                    
                    /* Tiptap elements style cloning inside pure html container print */
                    .print-container-frame .ProseMirror h2 { font-size: 22px; font-weight: 700; color: #1a1a1a; margin: 20px 0 10px; }
                    .print-container-frame .ProseMirror h3 { font-size: 18px; font-weight: 600; color: #333333; margin: 16px 0 8px; }
                    .print-container-frame .ProseMirror ul, .print-container-frame .ProseMirror ol { padding-left: 24px; margin: 4px 0 8px; color: #1a1a1a; }
                    .print-container-frame .ProseMirror p { margin: 8px 0; color: #222222; }
                    .print-container-frame .ProseMirror a { color: #0000EE !important; text-decoration: underline !important; pointer-events: auto !important; }
                    .print-container-frame .ProseMirror img { display: block; max-width: 100%; height: auto; margin: 10px 0; border-radius: 6px; break-inside: avoid !important; page-break-inside: avoid !important; }
                    .print-container-frame .ProseMirror table { width: 100%; border-collapse: collapse; break-inside: auto; page-break-inside: auto; }
                    .print-container-frame .ProseMirror tr, .print-container-frame .ProseMirror td, .print-container-frame .ProseMirror th { break-inside: avoid; page-break-inside: avoid; }
                    .print-container-frame .ProseMirror p, .print-container-frame .ProseMirror div, .print-container-frame .ProseMirror ul, .print-container-frame .ProseMirror ol, .print-container-frame .ProseMirror li { break-inside: auto; page-break-inside: auto; }
                    .print-container-frame .ProseMirror h3 { font-size: 18px; font-weight: 600; color: #333333; margin: 16px 0 8px; }
                    .print-container-frame .ProseMirror ul, .print-container-frame .ProseMirror ol { padding-left: 24px; margin: 4px 0 8px; color: #1a1a1a; }
                    .print-container-frame .ProseMirror p { margin: 8px 0; color: #222222; }
                    
                    /* Preserve exact Color setups on white canvas */
                    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                }
            `}</style>
            <div className="printable-note" style={{
                flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden',
                background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: 10,
                boxShadow: '0 4px 24px rgba(0,0,0,0.3)'
            }}>
                {/* Title Row with Close */}
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6, padding: '10px 14px 4px' }}>
                    <div style={{ display: 'inline-grid', alignItems: 'start', maxWidth: 450, minWidth: 60, flex: 1 }}>
                        <span style={{ visibility: 'hidden', gridArea: '1/1', whiteSpace: 'pre-wrap', wordBreak: 'break-word', padding: '0 0 6px 4px', fontSize: 20, fontWeight: 700, lineHeight: 1.4, fontFamily: 'inherit' }}>
                            {title || 'Note title...'}
                        </span>
                        <textarea
                            value={title}
                            onChange={e => setTitle(e.target.value.replace(/\n/g, ' '))}
                            placeholder="Note title..."
                            rows={1}
                            style={{
                                gridArea: '1/1',
                                width: '100%',
                                height: '100%',
                                resize: 'none',
                                overflow: 'hidden',
                                background: 'transparent',
                                border: 'none',
                                borderBottom: '1px solid var(--border-subtle)',
                                outline: 'none',
                                fontSize: 20,
                                fontWeight: 700,
                                color: 'var(--text-primary)',
                                padding: '0 0 6px 4px',
                                borderRadius: 0,
                                lineHeight: 1.4,
                                fontFamily: 'inherit',
                                margin: 0
                            }}
                        />
                    </div>
                    <button onClick={() => handlePrintNote()} title="Print / Export PDF" className="no-print" style={{ padding: '4px', borderRadius: 4, border: 'none', cursor: 'pointer', background: 'none', color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', transition: 'color .12s', marginLeft: 'auto', marginTop: 2 }}
                        onMouseEnter={e => e.currentTarget.style.color = '#e4e4e7'}
                        onMouseLeave={e => e.currentTarget.style.color = '#71717a'}
                    >
                        <Printer size={13} />
                    </button>
                    <button onClick={onBack} title="Close note" className="no-print" style={{ padding: '4px', borderRadius: 4, border: 'none', cursor: 'pointer', background: 'none', color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', transition: 'color .12s', marginTop: 2 }}
                        onMouseEnter={e => e.currentTarget.style.color = '#e4e4e7'}
                        onMouseLeave={e => e.currentTarget.style.color = '#71717a'}
                    >
                        <X size={15} />
                    </button>
                </div>

                {/* Toolbar */}
                <div className="no-print" style={{
                    display: 'flex', gap: 2, padding: '4px 14px 10px', borderBottom: '1px solid var(--border-highlight)',
                    flexShrink: 0, background: 'var(--bg-card)'
                }}>
                    <ToolBtn onClick={() => editor.chain().focus().toggleBold().run()} active={editor.isActive('bold')} title="Bold">
                        <Bold size={13} />
                    </ToolBtn>
                    <ToolBtn onClick={() => editor.chain().focus().toggleItalic().run()} active={editor.isActive('italic')} title="Italic">
                        <Italic size={13} />
                    </ToolBtn>
                    <ToolBtn onClick={() => {
                        if (editor.isActive('heading', { level: 2 })) {
                            editor.chain().focus().toggleHeading({ level: 3 }).run();
                        } else if (editor.isActive('heading', { level: 3 })) {
                            editor.chain().focus().setParagraph().run();
                        } else {
                            editor.chain().focus().toggleHeading({ level: 2 }).run();
                        }
                    }} active={editor.isActive('heading')} title="Cycle Headings (H2 > H3 > Normal)">
                        {editor.isActive('heading', { level: 2 }) ? <Heading2 size={13} /> :
                            editor.isActive('heading', { level: 3 }) ? <Heading3 size={13} /> :
                                <Heading1 size={13} />}
                    </ToolBtn>
                    <ToolBtn
                        onClick={() => {
                            if (editor.isActive('bulletList')) {
                                editor.chain().focus().toggleOrderedList().run();
                            } else if (editor.isActive('orderedList')) {
                                editor.chain().focus().toggleOrderedList().run();
                            } else {
                                editor.chain().focus().toggleBulletList().run();
                            }
                        }}
                        active={editor.isActive('bulletList') || editor.isActive('orderedList')}
                        title="Toggle List Mode"
                    >
                        {editor.isActive('orderedList') ? <ListOrdered size={13} /> : <List size={13} />}
                    </ToolBtn>

                    {/* Text Alignment Cycle Button */}
                    <ToolBtn
                        onClick={() => {
                            if (editor.isActive({ textAlign: 'left' })) {
                                editor.chain().focus().setTextAlign('center').run();
                            } else if (editor.isActive({ textAlign: 'center' })) {
                                editor.chain().focus().setTextAlign('right').run();
                            } else if (editor.isActive({ textAlign: 'right' })) {
                                editor.chain().focus().unsetTextAlign().run();
                            } else {
                                // Default is left, so first click moves to center
                                editor.chain().focus().setTextAlign('center').run();
                            }
                        }}
                        active={editor.isActive({ textAlign: 'center' }) || editor.isActive({ textAlign: 'right' })}
                        title="Cycle Alignment"
                    >
                        {editor.isActive({ textAlign: 'center' }) ? <AlignCenter size={13} /> :
                            editor.isActive({ textAlign: 'right' }) ? <AlignRight size={13} /> :
                                <AlignLeft size={13} />}
                    </ToolBtn>

                    <div style={{ width: 1, background: 'var(--bg-surface-hover)', margin: '2px 4px' }} />

                    {/* Plus Menu Tool */}
                    <div style={{ position: 'relative' }} ref={plusMenuRef}>
                        <ToolBtn onClick={() => setShowPlusMenu(!showPlusMenu)} active={showPlusMenu} title="Insert Menu">
                            <Plus size={14} />
                        </ToolBtn>
                        {showPlusMenu && (
                            <div style={{
                                position: 'absolute', top: '100%', left: 0, marginTop: 4, zIndex: 100,
                                background: 'var(--bg-elev-2)', border: '1px solid var(--border-subtle)', borderRadius: 8,
                                boxShadow: '0 8px 24px rgba(0,0,0,0.5)', minWidth: 120, padding: 4,
                            }}>
                                <div onClick={() => {
                                    if (imageInputRef.current) imageInputRef.current.click();
                                    setShowPlusMenu(false);
                                }} style={{ padding: '6px 10px', borderRadius: 5, cursor: 'pointer', fontSize: 11, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 8 }} onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                                    <ImageIcon size={12} /> Image
                                </div>
                                <div onClick={() => {
                                    const uid = `bm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
                                    editor.chain().focus().insertContent([{ type: 'bookmark', attrs: { url: '', uid } }]).run();
                                    setShowPlusMenu(false);
                                }} style={{ padding: '6px 10px', borderRadius: 5, cursor: 'pointer', fontSize: 11, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 8 }} onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                                    <LinkIcon size={12} /> Link Box
                                </div>
                                <div onClick={() => {
                                    editor.chain().focus().setHorizontalRule().run();
                                    setShowPlusMenu(false);
                                }} style={{ padding: '6px 10px', borderRadius: 5, cursor: 'pointer', fontSize: 11, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 8 }} onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                                    <div style={{ width: 12, height: 1, background: '#e4e4e7' }} /> Divider
                                </div>
                            </div>
                        )}
                        <input
                            ref={imageInputRef}
                            type="file"
                            accept="image/*"
                            style={{ display: 'none' }}
                            onChange={(e) => {
                                const file = e.target.files && e.target.files[0];
                                if (file) handleImageFileSelect(file);
                                e.target.value = '';
                            }}
                        />
                    </div>

                    <div style={{ width: 1, background: 'var(--bg-surface-hover)', margin: '2px 4px' }} />
                    <div style={{ display: 'flex', alignItems: 'center', gap: 0, background: editor.isActive('highlight') ? 'rgba(255,255,255,0.06)' : 'transparent', padding: '2px', borderRadius: 6 }}>
                        <ToolBtn onClick={() => editor.chain().focus().toggleHighlight({ color: highlightColor + '40' }).run()} active={editor.isActive('highlight')} title="Highlight">
                            <Highlighter size={13} />
                        </ToolBtn>

                        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }} ref={colorMenuRef}>
                            {/* Color Circle - Triggers native picker */}
                            <div style={{ position: 'relative', width: 14, height: 14, cursor: 'pointer', marginLeft: 2, zIndex: 5 }}>
                                <input
                                    type="color"
                                    onInput={(e) => handleColorPick(e.target.value, false)}
                                    onChange={(e) => handleColorPick(e.target.value, true)}
                                    value={highlightColor}
                                    style={{
                                        position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
                                        cursor: 'pointer', opacity: 0, zIndex: 6
                                    }}
                                />
                                <div style={{
                                    width: '100%', height: '100%', borderRadius: '50%', background: highlightColor,
                                    border: '1px solid rgba(255,255,255,0.3)'
                                }} />
                            </div>

                            {/* Arrow - Triggers Recent Menu */}
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    e.preventDefault();
                                    setShowRecentColors(!showRecentColors);
                                }}
                                style={{
                                    background: 'none', border: 'none', color: 'var(--text-tertiary)',
                                    cursor: 'pointer', padding: '0 4px', display: 'flex',
                                    alignItems: 'center', zIndex: 10, height: 20
                                }}
                                onMouseEnter={e => e.currentTarget.style.color = '#e4e4e7'}
                                onMouseLeave={e => e.currentTarget.style.color = '#71717a'}
                            >
                                <ChevronDown size={11} style={{ pointerEvents: 'none' }} />
                            </button>

                            {showRecentColors && (
                                <div style={{
                                    position: 'absolute', top: '100%', right: 0, marginTop: 8, zIndex: 100,
                                    background: 'color-mix(in oklab, var(--bg-elev-2) 94%, black 6%)', backdropFilter: 'blur(10px)',
                                    border: '1px solid var(--border-subtle)', borderRadius: 10,
                                    boxShadow: '0 12px 40px rgba(0,0,0,0.7)', padding: '10px',
                                    display: 'flex', gap: 8, minWidth: 'max-content'
                                }}>
                                    {recentColors.map((c, i) => (
                                        <div
                                            key={i}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleColorPick(c, true);
                                            }}
                                            style={{
                                                width: 22, height: 22, borderRadius: '50%', background: c,
                                                cursor: 'pointer', border: '2px solid rgba(255,255,255,0.15)',
                                                boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
                                                transition: 'transform .15s cubic-bezier(0.4, 0, 0.2, 1)'
                                            }}
                                            onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.25)'}
                                            onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
                                            title={c}
                                        />
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    <div style={{ width: 1, background: 'var(--bg-surface-hover)', margin: '2px 4px' }} />
                    <ToolBtn onClick={() => editor.chain().focus().undo().run()} title="Undo">
                        <Undo size={13} />
                    </ToolBtn>
                    <ToolBtn onClick={() => editor.chain().focus().redo().run()} title="Redo">
                        <Redo size={13} />
                    </ToolBtn>
                </div>

                {/* Editor Content */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '10px 14px 300px' }} className="custom-scrollbar">
                    <style>{`
          .ProseMirror { outline: none; font-size: 15px; }
          .ProseMirror p { margin: 0; }
          .ProseMirror h2 { font-size: 22px; font-weight: 700; color: var(--text-primary); margin: 20px 0 10px; }
          .ProseMirror h3 { font-size: 18px; font-weight: 600; color: var(--text-secondary); margin: 16px 0 8px; }
          .ProseMirror ul { padding-left: 24px; margin: 4px 0 8px; color: var(--text-primary); list-style-type: disc !important; }
          .ProseMirror ol { padding-left: 24px; margin: 4px 0 8px; color: var(--text-primary); list-style-type: decimal !important; }
          .ProseMirror li { margin: 2px 0; color: var(--text-primary); display: list-item !important; }
          .ProseMirror li::marker { color: var(--text-secondary); }
          .ProseMirror li p { margin: 0; }
          .ProseMirror strong { color: var(--text-primary); }
          .ProseMirror em { color: var(--text-secondary); }
          .ProseMirror blockquote { border-left: 3px solid var(--border-highlight); padding-left: 12px; margin: 8px 0; color: var(--text-secondary); }
          .ProseMirror code { background: rgba(148, 163, 184, 0.18); padding: 2px 5px; border-radius: 3px; font-size: 12px; font-family: 'Geist Mono', monospace; color: var(--text-primary); }
          .ProseMirror mark { border-radius: 0; padding: 0; color: inherit; display: inline; }
          .ProseMirror hr { border: none; border-top: 1px solid var(--border-highlight); margin: 16px 0; }
          .ProseMirror p.is-editor-empty:first-child::before {
            content: attr(data-placeholder);
            float: left; color: #3f3f46; pointer-events: none; height: 0;
          }
          .ProseMirror a {
            color: var(--brand-hover); text-decoration: underline; cursor: pointer;
          }
          .ProseMirror img {
            display: block;
            max-width: 100%;
            height: auto;
            margin: 10px 0;
            border-radius: 6px;
          }
        `}</style>

                    <div onClick={(e) => {
                        // Capture link clicks globally within the editor
                        if (e.target.tagName === 'A' && e.target.href) {
                            e.preventDefault();
                            if (onOpenLink) onOpenLink(e.target.href);
                        }
                    }}>
                        <EditorContent editor={editor} />
                    </div>
                </div>

                {/* Footer */}
                <div style={{
                    padding: '6px 14px', borderTop: '1px solid var(--border-subtle)', flexShrink: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    fontSize: 10, color: 'var(--text-tertiary)', fontFamily: "'Geist Mono', monospace",
                }}>
                    <span>Auto-saved</span>
                    <span>{new Date(note.updatedAt || note.createdAt).toLocaleDateString()}</span>
                </div>
            </div>
            {/* Image Viewer Overlay */}
            {previewImage && (
                <div 
                    style={{
                        position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
                        backgroundColor: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(10px)',
                        zIndex: 99999, display: 'flex', flexDirection: 'column',
                        alignItems: 'center', justifyContent: 'center'
                    }}
                    onClick={() => setPreviewImage(null)}
                >
                    <div 
                        style={{
                            position: 'absolute', top: 20, right: 20, display: 'flex', gap: 10
                        }}
                        onClick={e => e.stopPropagation()}
                    >
                        <button onClick={() => setImgRotation(r => r - 90)} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', padding: 8, borderRadius: 8, color: '#fff', cursor: 'pointer' }}><Undo size={20} /></button>
                        <button onClick={() => setImgRotation(r => r + 90)} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', padding: 8, borderRadius: 8, color: '#fff', cursor: 'pointer' }}><Redo size={20} /></button>
                        <button onClick={() => setImgZoom(z => Math.max(0.5, z - 0.25))} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', padding: 8, borderRadius: 8, color: '#fff', cursor: 'pointer' }}>-</button>
                        <button onClick={() => setImgZoom(z => Math.min(3, z + 0.25))} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', padding: 8, borderRadius: 8, color: '#fff', cursor: 'pointer' }}>+</button>
                        <button onClick={() => setPreviewImage(null)} style={{ background: 'rgba(251,113,133,0.2)', border: 'none', padding: 8, borderRadius: 8, color: '#fca5a5', cursor: 'pointer', marginLeft: 10 }}><X size={20} /></button>
                    </div>
                    <img 
                        src={previewImage} 
                        alt="Preview" 
                        onClick={e => e.stopPropagation()}
                        style={{
                            maxWidth: '90%', maxHeight: '80%', 
                            objectFit: 'contain',
                            transform: `scale(${imgZoom}) rotate(${imgRotation}deg)`,
                            transition: 'transform 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                            borderRadius: 8, boxShadow: '0 20px 50px rgba(0,0,0,0.5)'
                        }} 
                    />
                </div>
            )}
        </div>
    );};

export default NotesEditor;
