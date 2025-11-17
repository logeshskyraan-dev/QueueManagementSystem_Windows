export const ServerURL = (id) => {
  return `http://192.168.100.20:5007/active-users/${id}`
}

export const EndConnectionURL = (id) => {
  return `http://192.168.100.20:5007/end-connection/${id}`
}

export const ProfileURL = (profile_pic) => {
  return `http://192.168.100.20:5007/usersimage/${profile_pic}`
}

export default ServerURL
