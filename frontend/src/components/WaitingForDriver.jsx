// import React from 'react'
import PropTypes from 'prop-types';

const WaitingForDriver = (props) => {
    return (
        <div>
            <h5 className='p-1 text-center w-[93%] absolute top-0' onClick={() => {
                props.setWaitingForDriver(false)
            }}><i className="text-3xl text-gray-200 ri-arrow-down-wide-line"></i></h5>

            <div className='flex items-center justify-between'>
                <img className='h-12' src="https://swyft.pl/wp-content/uploads/2023/05/how-many-people-can-a-uberx-take.jpg" alt="" />
                <div className='text-right'>
                    <h2 className='text-lg font-medium capitalize'>
                        {props.driver?.fullname?.firstname} {props.driver?.fullname?.lastname}
                    </h2>
                    <h4 className='text-xl font-semibold -mt-1 -mb-1'>{props.driver?.vehicle?.plate}</h4>
                    <p className='text-sm text-gray-600'>{props.driver?.vehicle?.type}</p>
                    <h1 className='text-lg font-semibold'>{props.otp || ''}</h1>
                </div>
            </div>
            {props.onCancel && (
                <div className='mt-3 text-right'>
                    <button
                        onClick={props.onCancel}
                        className='px-4 py-2 rounded-lg bg-red-500 text-white hover:bg-red-600'
                    >
                        Cancel Ride
                    </button>
                </div>
            )}

            <div className='flex gap-2 justify-between flex-col items-center'>
                <div className='w-full mt-5'>
                    <div className='flex items-center gap-5 p-3 border-b-2'>
                        <i className="ri-map-pin-user-fill"></i>
                        <div>
                            <h3 className='text-lg font-medium'>{props.pickup?.address}</h3>
                            <p className='text-sm -mt-1 text-gray-600'>{props.pickup?.address}</p>
                        </div>
                    </div>
                    <div className='flex items-center gap-5 p-3 border-b-2'>
                        <i className="text-lg ri-map-pin-2-fill"></i>
                        <div>
                            <h3 className='text-lg font-medium'>{props.destination?.address}</h3>
                            <p className='text-sm -mt-1 text-gray-600'>{props.destination?.address}</p>
                        </div>
                    </div>
                    <div className='flex items-center gap-5 p-3'>
                        <i className="ri-currency-line"></i>
                        <div>
                            <h3 className='text-lg font-medium'>${props.fare || ''}</h3>
                            
                            <p className='text-sm -mt-1 text-gray-600'>Cash Cash</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
WaitingForDriver.propTypes = {
    waitingForDriver: PropTypes.bool.isRequired,
    setWaitingForDriver: PropTypes.func.isRequired,
    ride: PropTypes.shape({
        pickup: PropTypes.string,
        destination: PropTypes.string,
        fare: PropTypes.number,
    }),
};

export default WaitingForDriver;