import { useCallback, useEffect, useMemo, useState } from 'react'
import Taro from '@tarojs/taro'
import {
  Canvas,
  Image,
  Picker,
  ScrollView,
  Slider,
  Text,
  View
} from '@tarojs/components'

import {
  exportFile,
  fetchPalette,
  generatePattern,
  updateCellColor
} from '../../utils/api'

import { LANG_KEY, t } from '../../utils/i18n'



import './index.scss'



const GRID_OPTIONS = [

  { value: '15x15', label: '15 x 15 颗' },

  { value: '29x29', label: '29 x 29 颗' },

  { value: '32x32', label: '32 x 32 颗' },

  { value: '48x48', label: '48 x 48 颗' },

  { value: '58x58', label: '58 x 58 颗' },

  { value: '64x64', label: '64 x 64 颗' },

  { value: '87x87', label: '87 x 87 颗' },

  { value: '96x96', label: '96 x 96 颗' }

]



function clamp (value, min, max) {

  return Math.max(min, Math.min(max, value))

}



function formatSigned (value, autoText) {

  if (value === 0) return autoText

  return value > 0 ? `+${value}` : `${value}`

}



function queryRect (selector) {

  return new Promise((resolve) => {

    Taro.createSelectorQuery()

      .select(selector)

      .boundingClientRect((rect) => resolve(rect))

      .exec()

  })

}



function toUint8Array (raw) {

  if (raw instanceof ArrayBuffer) return new Uint8Array(raw)

  if (ArrayBuffer.isView(raw)) return new Uint8Array(raw.buffer)

  if (Array.isArray(raw)) return new Uint8Array(raw)

  return new Uint8Array([])

}



const sliderTheme = {

  activeColor: '#2563eb',

  backgroundColor: '#e8e8e8',

  blockColor: '#2563eb'

}
const sliderBlockSize = 27


export default function Index () {

  const [lang, setLang] = useState('zh')



  const [originalImagePath, setOriginalImagePath] = useState('')

  const [originalFileObj, setOriginalFileObj] = useState(null)

  const [previewImage, setPreviewImage] = useState('')

  const [generating, setGenerating] = useState(false)



  const [pixelMatrix, setPixelMatrix] = useState(null)

  const [gridSize, setGridSize] = useState({ width: 0, height: 0 })

  const [colorSummary, setColorSummary] = useState([])

  const [totalBeads, setTotalBeads] = useState(0)

  const [sessionId, setSessionId] = useState('')



  const [fullPaletteList, setFullPaletteList] = useState([])

  const [presets, setPresets] = useState({})



  const [palettePreset, setPalettePreset] = useState('221')

  const [gridMode, setGridMode] = useState('fixed')

  const [gridIndex, setGridIndex] = useState(3)

  const [pixelSize, setPixelSize] = useState(8)

  const [maxColors, setMaxColors] = useState(0)

  const [similarityThreshold, setSimilarityThreshold] = useState(0)

  const [contrast, setContrast] = useState(0)

  const [saturation, setSaturation] = useState(0)

  const [sharpness, setSharpness] = useState(0)

  const [removeBg, setRemoveBg] = useState(false)

  const [useDithering, setUseDithering] = useState(false)



  const [activeColors, setActiveColors] = useState([])

  const [editMode, setEditMode] = useState(false)

  const [canvasLayout, setCanvasLayout] = useState({ width: 320, height: 320, coordSize: 20, cellSize: 8 })

  const [canvasViewportWidth, setCanvasViewportWidth] = useState(0)

  const [displayScale, setDisplayScale] = useState(1)

  const [scrollXEnabled, setScrollXEnabled] = useState(false)



  const [showColorModal, setShowColorModal] = useState(false)

  const [editingCell, setEditingCell] = useState(null)



  const text = useCallback((key, vars) => t(lang, key, vars), [lang])



  const fullPaletteMap = useMemo(() => {

    const map = {}

    fullPaletteList.forEach((item) => {

      map[item.code] = item

    })

    return map

  }, [fullPaletteList])



  const colorDataMap = useMemo(() => {

    const map = {}

    colorSummary.forEach((item) => {

      map[item.code] = item

    })

    return map

  }, [colorSummary])



  const presetColorList = useMemo(() => {

    const preset = presets[palettePreset]

    if (!preset || !preset.codes) return fullPaletteList

    return preset.codes

      .map((code) => fullPaletteMap[code])

      .filter(Boolean)

  }, [presets, palettePreset, fullPaletteMap, fullPaletteList])



  const currentEditingCode = useMemo(() => {

    if (!editingCell || !pixelMatrix) return null

    return pixelMatrix[editingCell.row]?.[editingCell.col] || null

  }, [editingCell, pixelMatrix])



  const showToast = useCallback((title, icon = 'none') => {

    Taro.showToast({ title, icon, duration: 1800 })

  }, [])



  useEffect(() => {

    const cachedLang = Taro.getStorageSync(LANG_KEY)

    if (cachedLang === 'zh' || cachedLang === 'en') {

      setLang(cachedLang)

    }



    fetchPalette()

      .then((data) => {

        setFullPaletteList(data.colors || [])

        setPresets(data.presets || {})

      })

      .catch(() => {

        showToast(text('paletteLoadFailed'))

      })

  }, [showToast, text])



  const drawCanvas = useCallback(() => {

    if (!pixelMatrix || !gridSize.width || !gridSize.height) return



    const coordSize = 20

    const maxPatternDim = 600

    const cellSize = clamp(

      Math.floor(Math.min(maxPatternDim / gridSize.width, maxPatternDim / gridSize.height)),

      2,

      20

    )



    const patternW = gridSize.width * cellSize

    const patternH = gridSize.height * cellSize

    const width = coordSize + patternW + coordSize

    const height = coordSize + patternH + coordSize



    setCanvasLayout({ width, height, coordSize, cellSize })



    Taro.nextTick(() => {

      const ctx = Taro.createCanvasContext('patternCanvas')

      const activeSet = new Set(activeColors)



      ctx.setFillStyle('#FFFFFF')

      ctx.fillRect(0, 0, width, height)



      const ox = coordSize

      const oy = coordSize



      ctx.setFillStyle('#888888')

      ctx.setFontSize(Math.max(7, Math.floor(cellSize / 3)))

      ctx.setTextAlign('center')

      ctx.setTextBaseline('middle')



      for (let x = 0; x < gridSize.width; x += 1) {

        const cx = ox + x * cellSize + cellSize / 2

        ctx.fillText(String(x + 1), cx, oy - 10)

        ctx.fillText(String(gridSize.width - x), cx, oy + patternH + 10)

      }



      for (let y = 0; y < gridSize.height; y += 1) {

        const cy = oy + y * cellSize + cellSize / 2

        ctx.fillText(String(y + 1), ox - 10, cy)

        ctx.fillText(String(y + 1), ox + patternW + 10, cy)

      }



      const showCodes = cellSize >= 16



      for (let y = 0; y < gridSize.height; y += 1) {

        for (let x = 0; x < gridSize.width; x += 1) {

          const code = pixelMatrix[y][x]

          const cx = ox + x * cellSize

          const cy = oy + y * cellSize



          if (code === null) {

            const block = Math.max(2, Math.floor(cellSize / 4))

            for (let by = 0; by < cellSize; by += block) {

              for (let bx = 0; bx < cellSize; bx += block) {

                const ix = Math.floor(bx / block)

                const iy = Math.floor(by / block)

                ctx.setFillStyle((ix + iy) % 2 === 0 ? '#DCDCDC' : '#B4B4B4')

                ctx.fillRect(cx + bx, cy + by, Math.min(block, cellSize - bx), Math.min(block, cellSize - by))

              }

            }

          } else {

            const info = colorDataMap[code] || fullPaletteMap[code]

            const hex = info?.hex || '#FFFFFF'

            ctx.setFillStyle(hex)

            ctx.fillRect(cx, cy, cellSize, cellSize)



            if (activeSet.size > 0 && !activeSet.has(code)) {

              ctx.setFillStyle('rgba(255,255,255,0.72)')

              ctx.fillRect(cx, cy, cellSize, cellSize)

            }



            if (showCodes) {

              const r = parseInt(hex.slice(1, 3), 16) || 255

              const g = parseInt(hex.slice(3, 5), 16) || 255

              const b = parseInt(hex.slice(5, 7), 16) || 255

              const brightness = (r * 299 + g * 587 + b * 114) / 1000

              ctx.setFillStyle(brightness > 128 ? '#000000' : '#FFFFFF')

              ctx.setFontSize(Math.max(6, Math.floor(cellSize * 0.38)))

              ctx.fillText(code, cx + cellSize / 2, cy + cellSize / 2)

            }

          }

        }

      }



      if (cellSize >= 4) {

        ctx.setStrokeStyle('rgba(0,0,0,0.1)')

        ctx.setLineWidth(0.5)



        for (let x = 0; x <= gridSize.width; x += 1) {

          ctx.beginPath()

          ctx.moveTo(ox + x * cellSize, oy)

          ctx.lineTo(ox + x * cellSize, oy + patternH)

          ctx.stroke()

        }



        for (let y = 0; y <= gridSize.height; y += 1) {

          ctx.beginPath()

          ctx.moveTo(ox, oy + y * cellSize)

          ctx.lineTo(ox + patternW, oy + y * cellSize)

          ctx.stroke()

        }

      }



      ctx.draw(false)

    })

  }, [pixelMatrix, gridSize, colorDataMap, fullPaletteMap, activeColors])



  useEffect(() => {

    drawCanvas()

  }, [drawCanvas])

  useEffect(() => {

    if (!pixelMatrix) return

    Taro.nextTick(() => {

      queryRect('#canvasScroll').then((rect) => {

        if (rect && rect.width) {

          setCanvasViewportWidth(rect.width)

        }

      })

    })

  }, [pixelMatrix, canvasLayout.width, canvasLayout.height])



  useEffect(() => {

    if (!canvasLayout.width) return

    let viewportWidth = canvasViewportWidth

    if (!viewportWidth) {

      try {

        const info = Taro.getSystemInfoSync()

        viewportWidth = (info && info.windowWidth ? info.windowWidth : 0) - 48

      } catch (err) {

        viewportWidth = 0

      }

    }

    if (!viewportWidth || viewportWidth <= 0) return

    const scale = Math.min(1, viewportWidth / canvasLayout.width)

    const minScale = 0.7

    if (scale < minScale) {

      setDisplayScale(1)

      setScrollXEnabled(true)

    } else {

      setDisplayScale(scale)

      setScrollXEnabled(false)

    }

  }, [canvasLayout.width, canvasViewportWidth])







  const displayWidth = Math.round(canvasLayout.width * (displayScale || 1))

  const displayHeight = Math.round(canvasLayout.height * (displayScale || 1))

  const canvasContainerClass = scrollXEnabled ? 'canvas-container scrolling' : 'canvas-container'

  const canvasWrapperWidth = scrollXEnabled ? displayWidth + 'px' : '100%'



  const handleChooseImage = async () => {

    try {

      const res = await Taro.chooseImage({

        count: 1,

        sizeType: ['compressed'],

        sourceType: ['album', 'camera']

      })



      const file = res.tempFiles?.[0]

      const path = res.tempFilePaths?.[0]

      if (!path) return



      const type = file?.type || ''

      if (type && !type.startsWith('image/')) {

        showToast(text('uploadTypeError'))

        return

      }



      if (file?.size && file.size > 20 * 1024 * 1024) {

        showToast(text('uploadSizeError'))

        return

      }



      setOriginalImagePath(path)

      setOriginalFileObj(file?.originalFileObj || null)

      setPreviewImage(path)

      setPixelMatrix(null)

      setColorSummary([])

      setTotalBeads(0)

      setSessionId('')

      setEditMode(false)

      setActiveColors([])

    } catch (err) {

      if (String(err?.errMsg || '').includes('cancel')) return

      showToast(text('uploadFirst'))

    }

  }



  const handleGenerate = async () => {

    if (!originalImagePath) {

      showToast(text('uploadFirst'))

      return

    }



    const formData = {

      mode: gridMode === 'fixed' ? 'fixed_grid' : 'pixel_size',

      use_dithering: useDithering ? 'true' : 'false',

      palette_preset: palettePreset,

      max_colors: String(maxColors),

      similarity_threshold: String(similarityThreshold),

      remove_bg: removeBg ? 'true' : 'false',

      contrast: String(contrast),

      saturation: String(saturation),

      sharpness: String(sharpness)

    }



    if (gridMode === 'fixed') {

      const [w, h] = GRID_OPTIONS[gridIndex].value.split('x')

      formData.grid_width = w

      formData.grid_height = h

    } else {

      formData.pixel_size = String(pixelSize)

    }



    setGenerating(true)

    try {

      const data = await generatePattern({

        filePath: originalImagePath,

        fileObj: originalFileObj,

        formData

      })

      setSessionId(data.session_id)

      setPixelMatrix(data.pixel_matrix)

      setGridSize(data.grid_size)

      setColorSummary(data.color_summary || [])

      setTotalBeads(data.total_beads || 0)

      setPalettePreset(data.palette_preset || palettePreset)

      setActiveColors([])

      setEditMode(false)

    } catch (err) {

      showToast(err.message || text('generateFailed'))

    } finally {

      setGenerating(false)

    }

  }



  const toggleColorHighlight = (code) => {

    setActiveColors((prev) => {

      if (prev.includes(code)) {

        return prev.filter((item) => item !== code)

      }

      return [...prev, code]

    })

  }



  const handleCanvasTap = async (e) => {

    if (!editMode || !pixelMatrix) return



    const rect = await queryRect('#canvasWrapper')

    if (!rect) return



    const pointX = e.detail?.x ?? e.changedTouches?.[0]?.x ?? e.changedTouches?.[0]?.pageX ?? 0

    const pointY = e.detail?.y ?? e.changedTouches?.[0]?.y ?? e.changedTouches?.[0]?.pageY ?? 0



    const safeScale = displayScale || 1

    const localX = (pointX - rect.left) / safeScale

    const localY = (pointY - rect.top) / safeScale



    const col = Math.floor((localX - canvasLayout.coordSize) / canvasLayout.cellSize)

    const row = Math.floor((localY - canvasLayout.coordSize) / canvasLayout.cellSize)



    if (row >= 0 && row < gridSize.height && col >= 0 && col < gridSize.width) {

      setEditingCell({ row, col })

      setShowColorModal(true)

    }

  }



  const handlePickColor = async (newCode) => {

    if (!editingCell || !pixelMatrix || !sessionId) {

      setShowColorModal(false)

      return

    }



    const { row, col } = editingCell

    const oldCode = pixelMatrix[row][col]

    if (oldCode === newCode) {

      setShowColorModal(false)

      return

    }



    const nextMatrix = pixelMatrix.map((line) => line.slice())

    nextMatrix[row][col] = newCode

    setPixelMatrix(nextMatrix)



    try {

      const data = await updateCellColor({

        session_id: sessionId,

        row,

        col,

        new_code: newCode

      })

      setColorSummary(data.color_summary || [])

      setTotalBeads(data.total_beads || 0)

      setShowColorModal(false)

      setEditingCell(null)

    } catch (err) {

      const rollback = pixelMatrix.map((line) => line.slice())

      rollback[row][col] = oldCode

      setPixelMatrix(rollback)

      showToast(err.message || text('updateFailed'))

      setShowColorModal(false)

      setEditingCell(null)

    }

  }



  const saveArrayBufferForMiniProgram = async (buffer, ext) => {

    const basePath =

      (Taro.env && Taro.env.USER_DATA_PATH) ||

      (typeof wx !== 'undefined' && wx.env ? wx.env.USER_DATA_PATH : '')



    if (!basePath) {

      throw new Error('File system unavailable')

    }



    const filePath = `${basePath}/beadcraft_${Date.now()}.${ext}`

    const fs = Taro.getFileSystemManager()



    await new Promise((resolve, reject) => {

      fs.writeFile({

        filePath,

        data: buffer,

        success: resolve,

        fail: reject

      })

    })



    return filePath

  }



  const saveArrayBufferForWeb = (buffer, ext) => {

    const bytes = toUint8Array(buffer)

    const mime = ext === 'pdf' ? 'application/pdf' : 'image/png'

    const g = typeof globalThis !== 'undefined' ? globalThis : {}

    const BlobCtor = g.Blob

    const URLCtor = g.URL || g.webkitURL

    const doc = g.document



    if (!BlobCtor || !URLCtor || !doc) {

      throw new Error('Web file API unavailable')

    }



    const blob = new BlobCtor([bytes], { type: mime })

    const url = URLCtor.createObjectURL(blob)

    const link = doc.createElement('a')

    link.href = url

    link.download = `beadcraft_${Date.now()}.${ext}`

    doc.body.appendChild(link)

    link.click()

    link.remove()

    URLCtor.revokeObjectURL(url)

  }



  const handleExport = async (type) => {

    if (!pixelMatrix) return



    const colorMap = {}

    colorSummary.forEach((item) => {

      colorMap[item.code] = item.hex

    })



    pixelMatrix.forEach((row) => {

      row.forEach((code) => {

        if (code && !colorMap[code] && fullPaletteMap[code]) {

          colorMap[code] = fullPaletteMap[code].hex

        }

      })

    })



    const payload =

      type === 'png'

        ? {

            session_id: sessionId,

            pixel_matrix: pixelMatrix,

            color_data: colorMap,

            color_summary: colorSummary,

            cell_size: 20,

            show_grid: true,

            show_codes_in_cells: true,

            show_coordinates: true,

            palette_preset: palettePreset

          }

        : {

            session_id: sessionId,

            pixel_matrix: pixelMatrix,

            color_summary: colorSummary,

            show_codes_in_cells: true,

            show_coordinates: true,

            palette_preset: palettePreset

          }



    try {

      const data = await exportFile(type, payload)



      if (Taro.getEnv() === Taro.ENV_TYPE.WEB) {

        saveArrayBufferForWeb(data, type)

      } else {

        const filePath = await saveArrayBufferForMiniProgram(data, type)

        if (type === 'png') {

          await Taro.previewImage({

            urls: [filePath],

            current: filePath

          })

        } else {

          await Taro.openDocument({

            filePath,

            showMenu: true,

            fileType: 'pdf'

          })

        }

      }



      showToast(type === 'png' ? text('pngSuccess') : text('pdfSuccess'), 'success')

    } catch (err) {

      showToast(type === 'png' ? text('pngFailed') : text('pdfFailed'))

    }

  }






  const switchLanguage = (nextLang) => {

    setLang(nextLang)

    Taro.setStorageSync(LANG_KEY, nextLang)

  }



  return (

    <View className='page'>

      <View className='header'>

        <Text className='header-logo'>{text('appName')}</Text>

        <View className='header-right'>

          <View className='lang-switcher'>

            <View

              className={`lang-btn ${lang === 'zh' ? 'active' : ''}`}

              onClick={() => switchLanguage('zh')}

            >

              CN

            </View>

            <View

              className={`lang-btn ${lang === 'en' ? 'active' : ''}`}

              onClick={() => switchLanguage('en')}

            >

              EN

            </View>

          </View>


        </View>

      </View>



      <View className='main-container'>

        <View className='left-panel'>

          <View className={`upload-area ${previewImage ? 'has-image' : ''}`} onClick={handleChooseImage}>

            <Text className='upload-area-icon'>+</Text>

            <Text className='upload-area-text'>{text('uploadDropHint')}</Text>

            <Text className='upload-area-hint'>{text('uploadFormatHint')}</Text>

          </View>



          {!!previewImage && (

            <View className='preview-section'>

              <Image src={previewImage} mode='aspectFit' className='preview-image' />

            </View>

          )}



          {!!previewImage && (

            <View id='settings-panel'>

              <View className='section section-no-border'>

                <Text className='section-title'>{text('palettePreset')}</Text>

                <View className='preset-group'>

                  {['96', '120', '144', '168', '221'].map((preset) => (

                    <View

                      key={preset}

                      className={`preset-btn ${palettePreset === preset ? 'active' : ''}`}

                      onClick={() => setPalettePreset(preset)}

                    >

                      {preset}

                    </View>

                  ))}

                </View>

              </View>



              <View className='section'>

                <Text className='section-title'>{text('boardSize')}</Text>

                <View className='radio-group'>

                  <View className='radio-item' onClick={() => setGridMode('fixed')}>

                    <View className={`radio-dot ${gridMode === 'fixed' ? 'active' : ''}`} />

                    <Text>{text('fixedGrid')}</Text>

                  </View>

                  <View className='radio-item' onClick={() => setGridMode('pixel')}>

                    <View className={`radio-dot ${gridMode === 'pixel' ? 'active' : ''}`} />

                    <Text>{text('pixelBlock')}</Text>

                  </View>

                </View>



                {gridMode === 'fixed' ? (

                  <Picker

                    mode='selector'

                    range={GRID_OPTIONS.map((item) => item.label)}

                    value={gridIndex}

                    onChange={(e) => setGridIndex(Number(e.detail.value))}

                  >

                    <View className='picker-value'>{GRID_OPTIONS[gridIndex].label}</View>

                  </Picker>

                ) : (

                  <View className='form-group'>

                    <Text className='form-label'>{text('pixelBlockLabel')}: {pixelSize}px</Text>

                    <Slider

                      className='range-slider'
                      blockSize={sliderBlockSize}

                      min={4}

                      max={32}

                      step={1}

                      value={pixelSize}

                      onChanging={(e) => setPixelSize(e.detail.value)}

                      activeColor={sliderTheme.activeColor}

                      backgroundColor={sliderTheme.backgroundColor}

                      blockColor={sliderTheme.blockColor}

                    />

                  </View>

                )}

              </View>



              <View className='section'>

                <Text className='section-title'>{text('colorControls')}</Text>



                <View className='form-group'>

                  <Text className='form-label'>{text('maxColors')}: {maxColors === 0 ? text('auto') : maxColors}</Text>

                  <Slider

                    className='range-slider'
                      blockSize={sliderBlockSize}

                    min={0}

                    max={60}

                    step={1}

                    value={maxColors}

                    onChanging={(e) => setMaxColors(e.detail.value)}

                    activeColor={sliderTheme.activeColor}

                    backgroundColor={sliderTheme.backgroundColor}

                    blockColor={sliderTheme.blockColor}

                  />

                  <Text className='form-hint'>{text('maxColorsHint')}</Text>

                </View>



                <View className='form-group'>

                  <Text className='form-label'>{text('mergeThreshold')}: {similarityThreshold === 0 ? text('off') : similarityThreshold}</Text>

                  <Slider

                    className='range-slider'
                      blockSize={sliderBlockSize}

                    min={0}

                    max={50}

                    step={1}

                    value={similarityThreshold}

                    onChanging={(e) => setSimilarityThreshold(e.detail.value)}

                    activeColor={sliderTheme.activeColor}

                    backgroundColor={sliderTheme.backgroundColor}

                    blockColor={sliderTheme.blockColor}

                  />

                  <Text className='form-hint'>{text('mergeHint')}</Text>

                </View>

              </View>



              <View className='section'>

                <Text className='section-title'>{text('imageAdjustments')}</Text>



                <View className='form-group'>

                  <Text className='form-label'>{text('contrast')}: {formatSigned(contrast, text('auto'))}</Text>

                  <Slider

                    className='range-slider'
                      blockSize={sliderBlockSize}

                    min={-50}

                    max={50}

                    step={1}

                    value={contrast}

                    onChanging={(e) => setContrast(e.detail.value)}

                    activeColor={sliderTheme.activeColor}

                    backgroundColor={sliderTheme.backgroundColor}

                    blockColor={sliderTheme.blockColor}

                  />

                </View>



                <View className='form-group'>

                  <Text className='form-label'>{text('saturation')}: {formatSigned(saturation, text('auto'))}</Text>

                  <Slider

                    className='range-slider'
                      blockSize={sliderBlockSize}

                    min={-50}

                    max={50}

                    step={1}

                    value={saturation}

                    onChanging={(e) => setSaturation(e.detail.value)}

                    activeColor={sliderTheme.activeColor}

                    backgroundColor={sliderTheme.backgroundColor}

                    blockColor={sliderTheme.blockColor}

                  />

                </View>



                <View className='form-group'>

                  <Text className='form-label'>{text('sharpness')}: {formatSigned(sharpness, text('auto'))}</Text>

                  <Slider

                    className='range-slider'
                      blockSize={sliderBlockSize}

                    min={-50}

                    max={50}

                    step={1}

                    value={sharpness}

                    onChanging={(e) => setSharpness(e.detail.value)}

                    activeColor={sliderTheme.activeColor}

                    backgroundColor={sliderTheme.backgroundColor}

                    blockColor={sliderTheme.blockColor}

                  />

                  <Text className='form-hint'>{text('adjustHint')}</Text>

                </View>

              </View>



              <View className='section'>

                <Text className='section-title'>{text('bgRemoval')}</Text>

                <View className='checkbox-item' onClick={() => setRemoveBg((prev) => !prev)}>

                  <View className={`checkbox-box ${removeBg ? 'checked' : ''}`}>{removeBg ? '?' : ''}</View>

                  <Text>{text('autoRemoveBg')}</Text>

                </View>

                <Text className='form-hint'>{text('bgHint')}</Text>

              </View>



              <View className='section'>

                <Text className='section-title'>{text('dithering')}</Text>

                <View className='checkbox-item' onClick={() => setUseDithering((prev) => !prev)}>

                  <View className={`checkbox-box ${useDithering ? 'checked' : ''}`}>{useDithering ? '?' : ''}</View>

                  <Text>{text('enableDithering')}</Text>

                </View>

                <Text className='form-hint'>{text('ditheringHint')}</Text>

              </View>



              <View className='section section-no-border section-generate'>

                <View

                  className={`btn btn-primary ${generating ? 'is-disabled' : ''}`}

                  onClick={generating ? undefined : handleGenerate}

                >

                  {generating ? text('generating') : text('generate')}

                </View>

              </View>

            </View>

          )}

        </View>



        <View className='right-panel'>

          {!pixelMatrix && (

            <View className='empty-state'>

              <Text className='empty-state-icon'>{String.fromCharCode(0x25A8)}</Text>

              <Text className='empty-state-text'>{text('empty')}</Text>

            </View>

          )}



          {!!pixelMatrix && (

            <View className='result-area'>

              <View className='canvas-toolbar'>

                <View className={`toggle-btn ${editMode ? 'active' : ''}`} onClick={() => setEditMode((prev) => !prev)}>

                  {editMode ? text('exitEdit') : text('edit')}

                </View>

                <View className='toolbar-spacer' />

                <View className='btn btn-secondary' onClick={() => handleExport('png')}>

                  {text('exportPng')}

                </View>

                <View className='btn btn-secondary' onClick={() => handleExport('pdf')}>

                  {text('exportPdf')}

                </View>

              </View>



              <ScrollView

                id='canvasScroll'

                className='canvas-scroll'

                scrollX={scrollXEnabled}

                enhanced

                showScrollbar={false}

              >

                <View

                  className={canvasContainerClass}

                  id='canvasWrapper'

                  onClick={handleCanvasTap}

                  style={{ width: canvasWrapperWidth }}

                >

                  <Canvas

                    id='patternCanvas'

                    canvasId='patternCanvas'

                    width={canvasLayout.width}

                    height={canvasLayout.height}

                    className='pattern-canvas'

                    style={{ width: displayWidth + 'px', height: displayHeight + 'px' }}

                  />

                </View>

              </ScrollView>



              <View className='color-panel'>

                <Text className='color-panel-title'>{text('colorsUsed')}</Text>

                <View className='color-list'>

                  {colorSummary.map((item) => {

                    const active = activeColors.includes(item.code)

                    return (

                      <View

                        key={item.code}

                        className={`color-tag ${active ? 'active' : ''}`}

                        onClick={() => toggleColorHighlight(item.code)}

                      >

                        <View className='color-swatch' style={{ backgroundColor: item.hex }} />

                        <Text className='color-code'>{item.code}</Text>

                        <Text className='color-name'>{item.name}</Text>

                        <Text className='color-count'>{item.count}</Text>

                      </View>

                    )

                  })}

                </View>

                <Text className='color-total'>{text('colorsTotal', { colors: colorSummary.length, beads: totalBeads })}</Text>

              </View>

            </View>

          )}

        </View>

      </View>



      {showColorModal && (

        <View className='modal-mask' onClick={() => setShowColorModal(false)}>

          <View className='modal-card' onClick={(e) => e.stopPropagation()}>

            <View className='modal-head'>

              <Text className='section-title modal-title'>{text('chooseColor')}</Text>

              <View className='btn btn-secondary modal-close' onClick={() => setShowColorModal(false)}>{text('close')}</View>

            </View>

            <ScrollView scrollY className='modal-list'>

              {presetColorList.map((item) => (

                <View

                  key={item.code}

                  className={`modal-item ${currentEditingCode === item.code ? 'active' : ''}`}

                  onClick={() => handlePickColor(item.code)}

                >

                  <View className='color-swatch' style={{ backgroundColor: item.hex }} />

                  <Text className='color-code'>{item.code}</Text>

                  <Text className='color-name'>{item.name}</Text>

                </View>

              ))}

            </ScrollView>

          </View>

        </View>

      )}

    </View>

  )

}







































