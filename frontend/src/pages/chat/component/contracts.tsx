import * as api from '@/api'
import IconFile from '@/assets/chat/file.svg'
import IconMore from '@/assets/chat/more.svg'
import IconObjectActive from '@/assets/chat/object@active.svg'
import IconSearch from '@/assets/chat/search.svg'
import { PlusCircleOutlined } from '@ant-design/icons'
import { useRequest } from 'ahooks'
import {
  Button,
  Checkbox,
  Dropdown,
  Empty,
  Input,
  Modal,
  Spin,
  Tooltip,
} from 'antd'
import { useMemo, useState } from 'react'
import styles from './contracts.module.scss'

function ContractItem(props: { item: API.Document }) {
  const { item } = props

  const moreMenu = useMemo(() => {
    return [
      {
        key: 'Read',
        label: '阅读',
      },
      {
        key: 'Suspend',
        label: '暂停',
      },
      {
        key: 'Remove',
        label: '移除',
      },
    ]
  }, [item])

  return (
    <div className={styles['contracts__item']}>
      <div className={styles['name']} title={item.document_name}>
        {item.document_name}
      </div>
      <div className={styles['actions']}>
        <Tooltip
          classNames={{
            root: styles['contracts-tooltip'],
          }}
          title="挖掘"
        >
          <Button color="primary" variant="text" shape="circle" size="small">
            <img src={IconObjectActive} />
          </Button>
        </Tooltip>

        <Dropdown menu={{ items: moreMenu }}>
          <Button color="primary" variant="text" shape="circle" size="small">
            <img src={IconMore} />
          </Button>
        </Dropdown>
      </div>
    </div>
  )
}

export default function Contracts(props: {
  list: API.Document[]
  onAdd?: (list: API.Document[]) => void
}) {
  const { list, onAdd } = props

  /* 搜索已选文档 */
  const [keyword, setKeyword] = useState('')
  const filteredList = useMemo(() => {
    const kw = keyword.trim()
    if (!kw) return list
    return list.filter((o) => o.document_name?.includes(kw))
  }, [list, keyword])

  /* 添加文档弹窗 */
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<string[]>([])
  const {
    data: repoList,
    loading: repoLoading,
    run: fetchRepoList,
  } = useRequest(
    async () => {
      const { data } = await api.repository.list()
      return data ?? []
    },
    { manual: true },
  )

  const existingNames = useMemo(() => {
    return new Set(list.map((o) => o.document_name))
  }, [list])

  const openModal = () => {
    setSelected([])
    setOpen(true)
    fetchRepoList()
  }

  const handleOk = () => {
    const docs = (repoList ?? [])
      .filter((o) => selected.includes(o.file_name))
      .map((o) => ({
        document_id: o.file_name,
        document_name: o.file_name,
        content_with_weight: '',
      }))
    onAdd?.(docs)
    setOpen(false)
  }

  return (
    <div className={styles['contracts']}>
      <div className={styles['contracts__search']}>
        <Input
          placeholder="搜索文档"
          suffix={<img src={IconSearch} alt="search" />}
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
        />

        <Button color="default" variant="outlined" onClick={openModal}>
          <PlusCircleOutlined />
          添加
        </Button>
      </div>

      <div className={styles['contracts__title']}>已选择的文档</div>

      <div className={styles['contracts__list']}>
        {filteredList.map((item) => (
          <ContractItem key={item.document_id} item={item} />
        ))}
      </div>

      <Modal
        title="添加文档"
        open={open}
        width={420}
        destroyOnClose
        okText="添加"
        cancelText="取消"
        okButtonProps={{ disabled: selected.length === 0 }}
        onOk={handleOk}
        onCancel={() => setOpen(false)}
      >
        <Spin spinning={repoLoading}>
          {repoList?.length ? (
            <Checkbox.Group
              className={styles['contracts__add-list']}
              value={selected}
              onChange={(value) => setSelected(value as string[])}
            >
              {repoList.map((file) => {
                const added = existingNames.has(file.file_name)
                return (
                  <Checkbox
                    key={file.file_name}
                    value={file.file_name}
                    disabled={added}
                  >
                    <div className={styles['file-name']} title={file.file_name}>
                      <img className={styles['icon']} src={IconFile} />
                      {file.file_name}
                      {added && <span className={styles['added']}>已添加</span>}
                    </div>
                  </Checkbox>
                )
              })}
            </Checkbox.Group>
          ) : (
            !repoLoading && (
              <Empty description="知识库暂无文档，请先在知识库页面上传" />
            )
          )}
        </Spin>
      </Modal>
    </div>
  )
}
