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
    let payload = JSON.stringify(datauser);
    console.log(payload);

    /** generate token */
    let token = jwt.sign(payload, secret);

    /** define response */
    return response.json({
      success: true,
      logged: true,
      message: `Login Success`,
      data: datauser,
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
