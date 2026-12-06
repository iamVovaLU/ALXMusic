import { memo, useRef } from 'react'
import { View } from 'react-native'

import Text from '@/components/common/Text'
import Button from '../../Setting/components/Button'
import ChoosePath, { type ChoosePathType } from '@/components/common/ChoosePath'
import { useTheme } from '@/store/theme/hook'
import { createStyle, toast, confirmDialog, handleReadFile } from '@/utils/tools'
import { writeFile } from '@/utils/fs'
import { log } from '@/utils/log'
import {
  exportListenStats,
  exportListenStatsCsv,
  importListenStats,
} from '@/core/stats/listenStats'
import { version } from '../../../../../../package.json'

type IOMode = 'exportJson' | 'exportCsv' | 'import'

const pad2 = (num: number) => num < 10 ? '0' + num : String(num)
const stamp = () => {
  const d = new Date()
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}_${pad2(d.getHours())}${pad2(d.getMinutes())}`
}

/**
 * 听歌统计的导入导出。
 * 导出: 选择保存位置(目录), 生成 JSON 或 CSV
 * 导入: 选择 JSON 文件, 覆盖当前统计
 */
export default memo(() => {
  const theme = useTheme()
  const choosePathRef = useRef<ChoosePathType>(null)
  const modeRef = useRef<IOMode>('exportJson')

  const doExport = async(path: string, mode: IOMode) => {
    try {
      if (mode == 'exportCsv') {
        const csv = exportListenStatsCsv()
        const filePath = `${path}/alx_listen_stats_${stamp()}.csv`
        await writeFile(filePath, csv)
        toast('已导出 CSV: ' + filePath)
      } else {
        const data = exportListenStats(version)
        const filePath = `${path}/alx_listen_stats_${stamp()}.json`
        await writeFile(filePath, JSON.stringify(data, null, 2))
        toast(`已导出 JSON (${data.songs.length} 首歌 / ${Object.keys(data.daily).length} 天)`)
      }
    } catch (err: any) {
      log.error('export listen stats failed: ' + err.message)
      toast('导出失败: ' + (err?.message ?? err), 'long')
    }
  }

  const doImport = async(path: string) => {
    try {
      const raw = await handleReadFile<unknown>(path)
      const ok = await confirmDialog({
        title: '导入听歌统计',
        message: '导入会【覆盖】当前的听歌统计（歌曲累计 + 每日明细），原数据不可恢复。确定继续吗？',
        confirmButtonText: '覆盖导入',
      })
      if (!ok) return
      const result = await importListenStats(raw)
      toast(`导入成功: ${result.songs} 首歌 / ${result.days} 天`)
    } catch (err: any) {
      log.error('import listen stats failed: ' + err.message)
      toast('导入失败: ' + (err?.message ?? err), 'long')
    }
  }

  const handleClick = (mode: IOMode) => {
    modeRef.current = mode
    if (mode == 'import') {
      choosePathRef.current?.show({
        title: '选择要导入的 JSON 文件',
        dirOnly: false,
        filter: ['json'],
      })
    } else {
      choosePathRef.current?.show({
        title: mode == 'exportCsv' ? '选择 CSV 保存位置' : '选择 JSON 保存位置',
        dirOnly: true,
      })
    }
  }

  const onConfirmPath = (path: string) => {
    const mode = modeRef.current
    if (mode == 'import') {
      void doImport(path)
    } else {
      void doExport(path, mode)
    }
  }

  return (
    <View style={styles.box}>
      <Text size={12} color={theme['c-100']}>听歌统计导入 / 导出</Text>
      <Text size={10} color={theme['c-400']} style={styles.tip}>
        导出 JSON 可完整备份并在其他地方导入（覆盖当前统计）；导出 CSV 便于用 Excel / Python 分析。
      </Text>
      <View style={styles.btnRow}>
        <Button onPress={() => { handleClick('exportJson') }}>
          <Text size={12} color={theme['c-350']}>导出 JSON</Text>
        </Button>
        <Button onPress={() => { handleClick('exportCsv') }}>
          <Text size={12} color={theme['c-350']}>导出 CSV</Text>
        </Button>
        <Button onPress={() => { handleClick('import') }}>
          <Text size={12} color={theme['c-350']}>导入 JSON</Text>
        </Button>
      </View>
      <ChoosePath ref={choosePathRef} onConfirm={onConfirmPath} />
    </View>
  )
})

const styles = createStyle({
  box: { paddingTop: 10 },
  tip: { marginTop: 4, marginBottom: 8, lineHeight: 15 },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap' },
})
