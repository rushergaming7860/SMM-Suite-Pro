import React, { useState, useEffect } from 'react';
import { Trash2, FileVideo, Image as ImageIcon, Loader2, Play, RefreshCw, CheckSquare, Square, X, Plus } from 'lucide-react';

const Gallery = ({ brand, onSelectionChange }) => {
    const [files, setFiles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedPaths, setSelectedPaths] = useState(new Set());

    // Notify Parent of Selection (Single File for Blast Upload)
    useEffect(() => {
        if (onSelectionChange) {
            const first = selectedPaths.size > 0 ? Array.from(selectedPaths)[0] : null;
            onSelectionChange(first);
        }
    }, [selectedPaths, onSelectionChange]);

    // Import State
    const [showImportModal, setShowImportModal] = useState(false);
    const [importCandidate, setImportCandidate] = useState(null);
    const [allBrands, setAllBrands] = useState([]);
    const [targetBrandId, setTargetBrandId] = useState(brand?.id);

    // Fetch Brands for Dropdown
    useEffect(() => {
        if (window.electronAPI?.getUserData) {
            window.electronAPI.getUserData().then(data => {
                if (data && data.brands) {
                    setAllBrands(data.brands);
                }
            });
        }
    }, []);

    // Load files
    const loadFiles = async () => {
        if (window.electronAPI?.getGalleryFiles) {
            setLoading(true);
            try {
                // Determine Source: ./UserData/Gallery/{BrandName} based on backend logic
                const galleryFiles = await window.electronAPI.getGalleryFiles(brand.name);
                setFiles(galleryFiles);

                // Auto-Select Latest Logic (Rightfullislam_06.mp4)
                // Regex: Source Brand Name + _ + Number + .mp4
                // We sanitize brand name just in case, but usually it matches
                const escapedBrand = brand.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                const regex = new RegExp(`^${escapedBrand}_(\\d+)\\.mp4$`, 'i');

                let maxNum = -1;
                let bestFile = null;

                galleryFiles.forEach(f => {
                    const match = f.name.match(regex);
                    if (match) {
                        const num = parseInt(match[1], 10);
                        if (num > maxNum) {
                            maxNum = num;
                            bestFile = f.path;
                        }
                    }
                });

                if (bestFile) {
                    setSelectedPaths(new Set([bestFile]));
                } else {
                    setSelectedPaths(new Set()); // Reset if no match
                }
            } catch (e) {
                console.error("Failed to load gallery", e);
            } finally {
                setLoading(false);
            }
        }
    };

    useEffect(() => {
        loadFiles();
    }, [brand.name]);

    // Import Flow
    const handleImportClick = async () => {
        console.log("Import Video Clicked");
        console.log("electronAPI available:", !!window.electronAPI);
        console.log("openFileDialog available:", !!window.electronAPI?.openFileDialog);

        if (window.electronAPI?.openFileDialog) {
            try {
                const path = await window.electronAPI.openFileDialog({ brandId: brand?.id, brandName: brand?.name });
                console.log("File Dialog Result:", path);
                if (path) {
                    setImportCandidate(path);
                    setTargetBrandId(brand.id); // Default to current
                    setShowImportModal(true);
                }
            } catch (error) {
                console.error("Error opening file dialog:", error);
            }
        } else {
            alert("Import functionality not available. Please restart the app.");
        }
    };

    const confirmImport = async () => {
        if (!importCandidate || !targetBrandId) return;

        const targetBrand = allBrands.find(b => b.id === targetBrandId);
        if (!targetBrand) return;

        setLoading(true);
        setShowImportModal(false); // Close UI first

        try {
            await window.electronAPI.importMedia({
                filePath: importCandidate,
                targetBrandName: targetBrand.name
            });

            // Only reload if we imported to the CURRENT view
            if (targetBrand.id === brand.id) {
                await loadFiles();
            } else {
                setLoading(false); // fast toggle off
                // Maybe show toast "Imported to Other Profile"
            }
        } catch (e) {
            console.error("Import error", e);
            setLoading(false);
        } finally {
            setImportCandidate(null);
        }
    };

    // Selection Logic
    const toggleSelection = (path) => {
        const newSelection = new Set(selectedPaths);
        if (newSelection.has(path)) {
            newSelection.delete(path);
        } else {
            newSelection.add(path);
        }
        setSelectedPaths(newSelection);
    };

    const handleSelectAll = () => {
        if (selectedPaths.size === files.length) {
            setSelectedPaths(new Set()); // Deselect all
        } else {
            const allPaths = new Set(files.map(f => f.path));
            setSelectedPaths(allPaths);
        }
    };

    // Handle Delete (Single & Bulk)
    const handleDelete = async (e, filePath = null) => {
        e.stopPropagation();

        const pathsToDelete = filePath ? [filePath] : Array.from(selectedPaths);
        if (pathsToDelete.length === 0) return;

        const confirmMsg = pathsToDelete.length === 1
            ? 'Are you sure you want to delete this file?'
            : `Are you sure you want to delete ${pathsToDelete.length} files ? `;

        if (confirm(confirmMsg)) {
            try {
                // Delete sequentially
                for (const path of pathsToDelete) {
                    await window.electronAPI.deleteGalleryFile(path);
                }

                // Optimistic UI update
                setFiles(prev => prev.filter(f => !pathsToDelete.includes(f.path)));
                setSelectedPaths(new Set()); // Clear selection

            } catch (e) {
                console.error("Delete failed", e);
                loadFiles(); // Reload on error to sync state
            }
        }
    };

    // Handle Drag Start
    const handleDragStart = (e, filePath) => {
        e.preventDefault();
        if (window.electronAPI?.startDrag) {
            window.electronAPI.startDrag(filePath);
        }
    };

    return (
        <div className="h-full w-full bg-[#09090b] flex flex-col relative">
            {/* Header */}
            <div className="p-4 border-b border-[#27272a] flex items-center justify-between sticky top-0 bg-[#09090b]/95 backdrop-blur z-20">
                <div className="flex items-center gap-4">
                    <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                        <ImageIcon size={20} className="text-blue-500" />
                        Media Gallery
                        <span className="text-xs font-normal text-gray-500 ml-2">({files.length} items)</span>
                    </h2>

                    <button
                        onClick={handleImportClick}
                        className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-md transition-colors text-sm font-medium shadow-lg hover:shadow-blue-500/20"
                    >
                        <Plus size={16} />
                        Import Video
                    </button>

                    {/* Bulk Actions */}
                    {files.length > 0 && (
                        <button
                            onClick={handleSelectAll}
                            className="text-xs flex items-center gap-1 px-2 py-1 rounded hover:bg-[#27272a] text-gray-400 hover:text-white transition-colors ml-4"
                        >
                            {selectedPaths.size === files.length ? <CheckSquare size={14} /> : <Square size={14} />}
                            Select All
                        </button>
                    )}
                </div>

                <div className="flex items-center gap-2">
                    {selectedPaths.size > 0 && (
                        <button
                            onClick={(e) => handleDelete(e)}
                            className="flex items-center gap-2 px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-md transition-colors text-sm font-medium mr-2"
                        >
                            <Trash2 size={16} />
                            Delete {selectedPaths.size} Selected
                        </button>
                    )}

                    <button
                        onClick={loadFiles}
                        className="p-2 hover:bg-[#27272a] rounded-full text-gray-400 hover:text-white transition-colors"
                        title="Refresh"
                    >
                        <RefreshCw size={18} />
                    </button>
                </div>
            </div>

            {/* Grid */}
            <div className="flex-1 overflow-y-auto p-4 content-start">
                {loading ? (
                    <div className="h-full flex items-center justify-center text-gray-500 gap-2">
                        <Loader2 size={24} className="animate-spin" />
                        Loading Gallery...
                    </div>
                ) : files.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-gray-500 gap-2">
                        <ImageIcon size={48} className="opacity-20" />
                        <p>No media found locally for {brand.name}</p>
                        <button onClick={handleImportClick} className="text-blue-500 hover:underline">Import File</button>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                        {files.map((file) => {
                            const isSelected = selectedPaths.has(file.path);
                            return (
                                <div
                                    key={file.path}
                                    className={`
                                        group relative aspect-square bg-[#1a1a1a] rounded-xl overflow-hidden border transition-all
                                        ${isSelected ? 'border-blue-500 ring-1 ring-blue-500/50' : 'border-[#27272a] hover:border-gray-600'}
                                    `}
                                    onClick={() => toggleSelection(file.path)}
                                >
                                    {/* Selection Checkbox (Top-Left) */}
                                    <div className={`absolute top-2 left-2 z-20 transition-opacity ${isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                                        <div className={`
                                            w-5 h-5 rounded flex items-center justify-center backdrop-blur-sm border
                                            ${isSelected ? 'bg-blue-500 border-blue-500 text-white' : 'bg-black/40 border-white/30 text-transparent hover:border-white/80'}
                                        `}>
                                            <CheckSquare size={12} fill="currentColor" className={isSelected ? 'block' : 'hidden'} />
                                        </div>
                                    </div>

                                    {/* Drag Handler Overlay */}
                                    <div
                                        className="absolute inset-0 z-10 cursor-grab active:cursor-grabbing"
                                        draggable="true"
                                        onDragStart={(e) => handleDragStart(e, file.path)}
                                    />

                                    {/* Content */}
                                    {file.type === 'video' ? (
                                        <>
                                            <video
                                                src={`media-file://${encodeURIComponent(file.path)}`}
                                                className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity pointer-events-none"
                                                muted
                                            />
                                            {/* Play Icon */}
                                            < div className="absolute inset-0 flex items-center justify-center pointer-events-none" >
                                                <div className="bg-black/30 p-2 rounded-full backdrop-blur-sm">
                                                    <FileVideo size={20} className="text-white/80" />
                                                </div>
                                            </div >
                                        </>
                                    ) : (
                                        <img
                                            src={`media-file://${encodeURIComponent(file.path)}`}
                                            alt={file.name}
                                            className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity pointer-events-none"
                                            loading="lazy"
                                        />
                                    )}

                                    {/* Info Badge */}
                                    <div className="absolute bottom-0 inset-x-0 z-20 bg-gradient-to-t from-black/90 to-transparent p-2 pt-6">
                                        <p className="text-[10px] text-gray-300 truncate font-medium">
                                            {file.name}
                                        </p>
                                    </div>
                                </div >
                            );
                        })}
                    </div >
                )}
            </div >

            {/* Import Assignment Modal */}
            {
                showImportModal && (
                    <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
                        <div className="bg-[#1a1a1a] w-full max-w-md rounded-xl border border-[#333] shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
                            <div className="p-4 border-b border-[#333] flex items-center justify-between bg-[#222]">
                                <h3 className="font-semibold text-white">Import Video</h3>
                                <button onClick={() => setShowImportModal(false)} className="text-gray-400 hover:text-white">
                                    <X size={20} />
                                </button>
                            </div>

                            <div className="p-6 space-y-6">
                                {/* Preview (Mockup or Icon) */}
                                <div className="flex items-center gap-4 bg-[#111] p-3 rounded-lg border border-[#333]">
                                    <div className="w-16 h-16 bg-[#222] rounded flex items-center justify-center text-blue-500">
                                        <FileVideo size={32} />
                                    </div>
                                    <div className="overflow-hidden">
                                        <p className="text-sm text-gray-400">Selected File:</p>
                                        <p className="text-white truncate font-medium" title={importCandidate}>
                                            {importCandidate ? importCandidate.split(/[\\/]/).pop() : 'Unknown'}
                                        </p>
                                    </div>
                                </div>

                                {/* Assignment Dropdown */}
                                <div className="space-y-2">
                                    <label className="text-sm text-gray-400 font-medium">Assign Video To:</label>
                                    <select
                                        className="w-full bg-[#111] border border-[#333] rounded-lg p-3 text-white outline-none focus:border-blue-500 transition-colors appearance-none"
                                        value={targetBrandId || ''}
                                        onChange={(e) => setTargetBrandId(e.target.value)}
                                    >
                                        {allBrands.map(b => (
                                            <option key={b.id} value={b.id}>{b.name}</option>
                                        ))}
                                    </select>
                                </div>

                                <button
                                    onClick={confirmImport}
                                    className="w-full bg-blue-600 hover:bg-blue-500 text-white font-medium py-3 rounded-lg transition-all shadow-lg shadow-blue-900/20 active:scale-95"
                                >
                                    Confirm & Import
                                </button>
                            </div>
                        </div>
                    </div>
                )
            }
        </div >
    );
};

export default Gallery;
