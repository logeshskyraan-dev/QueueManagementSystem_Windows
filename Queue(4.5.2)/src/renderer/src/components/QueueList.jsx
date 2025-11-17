import React, { useState, useEffect } from 'react'
import { Table, Button, Form, Input, Modal, Space, message } from 'antd'
import axios from '../config/Axiosconfig'
import { Link } from 'react-router-dom'

const QueueList = () => {
  const [queues, setQueues] = useState([])
  const [isModalOpen, setIsModalOpen] = useState(false)

  const fetchQueues = async () => {
    try {
      const response = await axios.get('/api/queues')
      if (Array.isArray(response.data)) {
        setQueues(response.data)
      } else {
        console.error('Unexpected data format:', response.data)
        setQueues([]) // Reset queues to empty if unexpected
      }
    } catch (error) {
      console.error('Error fetching queues:', error)
      message.error('Failed to fetch the queue list')
    }
  }

  useEffect(() => {
    fetchQueues()
    // Ensure the URL points directly to the backend server (localhost:8011)
    const eventSource = new EventSource('https://queue.skyraantech.com/dev/api/events')

    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data)
      const { queueId, status } = data
      setQueues((prevQueues) =>
        prevQueues.map((queue) => (queue.id === queueId ? { ...queue, status } : queue))
      )
      message.info(`Queue ${queueId} status updated to: ${status}`)
    }

    return () => {
      eventSource.close() // Close the SSE connection when the component unmounts
    }
  }, [])

  const handleStatusChange = async (id) => {
    const updatedQueues = [...queues]
    const queueIndex = updatedQueues.findIndex((item) => item.id === id)

    if (queueIndex === -1) return // Check if queue exists

    const updatedQueue = updatedQueues[queueIndex]
    const newStatus =
      updatedQueue.status === 'Queue'
        ? 'Discussing'
        : updatedQueue.status === 'Discussing'
          ? 'Finished'
          : 'Queue'

    updatedQueues[queueIndex] = { ...updatedQueue, status: newStatus }
    setQueues(updatedQueues)

    try {
      const response = await axios.put(`/api/queues/${id}`, {
        status: newStatus
      })

      if (response.status === 200) {
        // message.success('Queue status updated successfully!');
      } else {
        message.error('Failed to update queue status')
      }
    } catch (error) {
      console.error('Error updating queue status:', error)
      message.error('Failed to update queue status')
    }
  }

  const [form] = Form.useForm()

  const handleFormSubmit = async (values) => {
    try {
      const userId = localStorage.getItem('userId')
      const response = await axios.post('/api/queues', {
        ...values,
        employee_id: userId // Include employee_id in the request payload
      })

      setQueues((prev) => [...prev, response.data.queue])
      message.success('Enquiry and schedule updated successfully!')
      setIsModalOpen(false) // Close the modal

      // Reset the form fields
      form.resetFields()
    } catch (error) {
      message.error('Failed to submit the enquiry')
    }
  }

  const columns = [
    {
      title: 'Name',
      dataIndex: 'title',
      key: 'title',
      render: (text) => <strong>{text || 'Untitled'}</strong>
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
      render: (text) => <span>{text || 'No description'}</span>
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status, record) => (
        <Button onClick={() => handleStatusChange(record.id)}>{status}</Button>
      )
    },
    {
      title: 'Action',
      key: 'action',
      render: (_, record) => (
        <Button onClick={() => handleStatusChange(record.id)} type="primary">
          Change Status
        </Button>
      )
    }
  ]

  return (
    <div style={{ maxWidth: '800px', margin: 'auto', padding: '20px' }}>
      <h1 style={{ textAlign: 'center' }}>Queue List</h1>

      <Table
        dataSource={queues}
        columns={columns}
        rowKey="id"
        bordered
        locale={{ emptyText: 'No queues available' }}
      />

      <Modal
        title="Enquiry Form"
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={null}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleFormSubmit}
          initialValues={{
            title: '',
            description: ''
          }}
        >
          <Form.Item
            label="Queue Title"
            name="title"
            rules={[{ required: true, message: 'Please enter a title!' }]}
          >
            <Input placeholder="Enter title" />
          </Form.Item>
          <Form.Item
            label="Description"
            name="description"
            rules={[{ required: true, message: 'Please enter a description!' }]}
          >
            <Input.TextArea rows={4} placeholder="Enter description" />
          </Form.Item>

          <Space style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit">
              Submit
            </Button>
          </Space>
        </Form>
      </Modal>

      <Button
        type="primary"
        onClick={() => setIsModalOpen(true)}
        style={{
          marginTop: '20px',
          display: 'block',
          marginLeft: 'auto',
          marginRight: 'auto'
        }}
      >
        Add for Discussion
      </Button>
      <Link to="/login">
        <Button type="light">Back</Button>
      </Link>
    </div>
  )
}

export default QueueList
