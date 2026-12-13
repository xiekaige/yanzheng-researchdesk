import IconFilter from '@/assets/chat/filter.svg'
import IconObject from '@/assets/chat/object.svg'
import IconSearch from '@/assets/chat/search.svg'
import Markdown from '@/components/markdown'
import '@/components/markdown/index.scss'
import { Button, Drawer, Input, Modal, Tooltip } from 'antd'
import { useMemo, useState } from 'react'
import styles from './citations.module.scss'

function CitationsItem(props: {
  item: API.Reference
  index: number
  onRead: () => void
  onLocate: () => void
}) {
  const { item, index, onRead, onLocate } = props

  const content = useMemo(() => {
    const template = document.createElement('template')
    template.innerHTML = item.content_with_weight
    return template.content.textContent ?? ''
  }, [item.content_with_weight])

  const pageNum = item.page_num_int?.[0]
  const sourceLabel = item.source_url
    ? item.evidence_kind === 'publication' ? '公告原文' : '网页搜索摘要'
    : undefined

  return (
    <div className={styles['citations__item']}>
      <div className={styles['actions']}>
        <Tooltip
          classNames={{
            root: styles['citations-tooltip'],
          }}
          title="Drill-down"
        >
          <Button color="primary" variant="text" shape="circle" size="small">
            <img src={IconObject} />
          </Button>
        </Tooltip>
      </div>

      <div className={styles['header']}>
        <div className={styles['name']} title={item.document_name}>
          {item.document_name}
        </div>
        <div className={styles['score']}>{index + 1}</div>
      </div>

      <div className={styles['desc']}>{content}</div>

      <div className={styles['footer']}>
        <div
          className={styles['footer-desc']}
          style={{ cursor: pageNum ? 'pointer' : 'default' }}
          onClick={pageNum ? onLocate : undefined}
        >
          {sourceLabel && <span>{sourceLabel} </span>}
          {pageNum ? `页码 ${pageNum}（点击查看）` : sourceLabel ? null : '页码 -'}
        </div>
        <Button
          className={styles['footer-button']}
          color="primary"
          variant="solid"
          onClick={onRead}
        >
          阅读
        </Button>
      </div>
    </div>
  )
}

export default function Citations(props: { list?: API.Reference[] }) {
  const { list } = props

  const [read, setRead] = useState<API.Reference | null>(null)
  const [locate, setLocate] = useState<API.Reference | null>(null)

  return (
    <div className={styles['citations']}>
      <div className={styles['citations__search']}>
        <Input
          placeholder="Search keywords in citations"
          suffix={<img src={IconSearch} alt="search" />}
        />

        <Button color="default" variant="outlined">
          <img src={IconFilter} />
          Filter
        </Button>
      </div>

      <div className={styles['citations__title']}>Selected citations</div>

      <div className={styles['citations__list']}>
        {list?.map((item, index) => (
          <CitationsItem
            key={item.id}
            item={item}
            index={index}
            onRead={() => setRead(item)}
            onLocate={() => setLocate(item)}
          />
        ))}
      </div>

      <Drawer
        title={read?.document_name ?? ''}
        width={800}
        onClose={() => setRead(null)}
        open={!!read}
        destroyOnClose
      >
        {read?.source_url && (
          <a href={read.source_url} target="_blank" rel="noopener noreferrer">打开网页原文</a>
        )}
        <Markdown value={read?.content_with_weight ?? ''} />
      </Drawer>

      <Modal
        title={locate?.document_name ?? ''}
        open={!!locate}
        onCancel={() => setLocate(null)}
        footer={null}
        width={600}
      >
        {locate && (
          <div>
            <p>
              <strong>所在页码：</strong>
              {locate.page_num_int?.length
                ? locate.page_num_int.join(', ')
                : '未知'}
            </p>
            <p>
              <strong>文档：</strong>
              {locate.document_name}
            </p>
            <div style={{ marginTop: 12 }}>
              <strong>原文内容：</strong>
              <div
                style={{
                  marginTop: 8,
                  maxHeight: 400,
                  overflow: 'auto',
                  padding: 12,
                  background: '#f5f5f5',
                  borderRadius: 8,
                }}
              >
                <Markdown value={locate.content_with_weight ?? ''} />
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
