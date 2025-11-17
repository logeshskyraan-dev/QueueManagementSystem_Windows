export const ServerURL = (id) => {
  return `https://queue.skyraantech.com/dev/active-users/${id}`
}

export const EndConnectionURL = (id) => {
  return `https://queue.skyraantech.com/dev/end-connection/${id}`
}

export const ProfileURL = (profile_pic) => {
  return `https://queue.skyraantech.com/dev/usersimage/${profile_pic}`
}

export default ServerURL
