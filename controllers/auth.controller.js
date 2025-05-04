const jwt = require(`jsonwebtoken`);
const userModel = require(`../models/index`).users;
const secret = `mokleters`;
const md5 = require(`md5`)

const authenticate = async (request, response, next) => {
  const dataLogin = {
    username: request.body.username,
    password: md5(request.body.password),
  };
  console.log(dataLogin);
  
  /** check data email and password on user's table */
  let datauser = await userModel.findOne({ where: { username: dataLogin.username, password: dataLogin.password } });

  /** if data user exists */
  if (datauser) {
    const payload = datauser.toJSON(); // ubah Sequelize instance ke plain object
    console.log(payload);

    /** generate token */
    const token = jwt.sign(payload, secret, { expiresIn: '24h' });

    /** define response */
    return response.json({
      success: true,
      logged: true,
      message: `Login Success`,
      data: payload,
      token: token,
    });
  }

  /** if data user is not exists */
  return response.status(401).json({
    success: false,
    logged: false,
    message: `Authentication Failed. Invalid username or password`,
  });
};

module.exports = authenticate;
